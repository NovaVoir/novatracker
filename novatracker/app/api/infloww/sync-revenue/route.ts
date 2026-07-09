import { NextRequest } from 'next/server'
import { getCreators, getTransactions, txTypeToField, centsToUSD, tsToDate } from '@/lib/infloww'
import { getSupabase } from '@/lib/supabase'
import { MODEL_NAMES } from '@/lib/models.config'

export const runtime = 'nodejs'

function matchModel(creatorName: string, userName: string, nickName: string): string | null {
  const sources = [creatorName, userName, nickName].map(s => s?.toLowerCase() ?? '')
  for (const model of MODEL_NAMES) {
    const m = model.toLowerCase()
    if (sources.some(s => s.includes(m))) return model
  }
  return null
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  // How many days back to sync (default 3 to catch delayed OF data)
  const days   = Number(searchParams.get('days') ?? '3')
  const model  = searchParams.get('model') // optional: sync only one model

  const now = new Date()
  const endTime = now.toISOString()

  // Start from midnight UTC (days+1) days ago so every BST calendar day is fully covered
  // e.g. days=5 → starts midnight UTC June 29 → captures all of BST June 30–July 5
  const startDay = new Date(now)
  startDay.setUTCHours(0, 0, 0, 0)
  startDay.setUTCDate(startDay.getUTCDate() - days - 1)
  const startTime = startDay.toISOString()

  try {
    const sb = getSupabase()
    const creators = await getCreators()

    type DayKey = string // "model|date"
    type DayBucket = {
      model_name: string
      date: string
      platform: string
      subscription_gross: number
      tips_gross: number
      message_gross: number
      posts_gross: number
      refund_gross: number
      total_earnings_gross: number
      new_fans: number
      active_fans: number
    }

    const buckets = new Map<DayKey, DayBucket>()

    const synced: string[] = []
    const skipped: string[] = []

    for (const creator of creators) {
      const modelName = matchModel(creator.name, creator.userName, creator.nickName)
      if (!modelName) { skipped.push(creator.name); continue }
      if (model && modelName !== model) continue

      const txns = await getTransactions(creator.id, startTime, endTime)

      for (const tx of txns) {
        const date = tsToDate(tx.createdTime)
        const key  = `${modelName}|${date}`

        if (!buckets.has(key)) {
          buckets.set(key, {
            model_name: modelName,
            date,
            platform: 'onlyfans_1st',
            subscription_gross: 0,
            tips_gross: 0,
            message_gross: 0,
            posts_gross: 0,
            refund_gross: 0,
            total_earnings_gross: 0,
            new_fans: 0,
            active_fans: 0,
          })
        }

        const bucket = buckets.get(key)!
        const gross  = centsToUSD(Math.abs(tx.amount))
        const field  = txTypeToField(tx.type)

        // Refunds reduce total; other types add to it
        if (field === 'refund_gross') {
          bucket.refund_gross          += gross
          bucket.total_earnings_gross  -= gross
        } else {
          bucket[field]                += gross
          bucket.total_earnings_gross  += gross
        }
      }

      if (txns.length > 0) synced.push(modelName)
    }

    const rows = Array.from(buckets.values())

    if (rows.length > 0) {
      // Delete stale rows for the exact (date, model_name, platform) combos we're replacing.
      // Upsert can't work reliably here because the DB UNIQUE constraint uses the old column
      // names (date, model) rather than (date, model_name, platform), causing silent inserts
      // of duplicates instead of updates.
      const dates  = [...new Set(rows.map(r => r.date))]
      const models = [...new Set(rows.map(r => r.model_name))]
      const { error: delErr } = await sb.from('revenue_daily')
        .delete()
        .in('date', dates)
        .in('model_name', models)
        .eq('platform', 'onlyfans_1st')
      if (delErr) return Response.json({ error: delErr.message }, { status: 500 })

      const { error } = await sb.from('revenue_daily').insert(rows)
      if (error) return Response.json({ error: error.message }, { status: 500 })
    }

    return Response.json({
      ok: true,
      synced,
      skipped,
      rows: rows.length,
      range: { start: startTime.slice(0, 10), end: endTime.slice(0, 10) },
      syncedAt: now.toISOString(),
    })
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 })
  }
}
