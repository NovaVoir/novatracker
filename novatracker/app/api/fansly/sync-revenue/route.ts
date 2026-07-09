import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

const TX_TYPES: Record<number, string> = {
  2110: 'media', 2111: 'media', 2112: 'media', 2113: 'media',
  2114: 'media', 2115: 'media', 2116: 'media', 2117: 'media',
  2118: 'subscription', 2119: 'subscription',
  2120: 'tip', 2121: 'tip', 2122: 'tip',
  7101: 'tip', 7102: 'tip', 7103: 'media',
  15001: 'subscription', 15002: 'subscription', 15003: 'subscription',
}

function toUSD(millicents: number): number {
  return Math.abs(millicents) / 1000
}

function getDateStr(createdAt: number): string {
  const ms = createdAt > 1e12 ? createdAt : createdAt * 1000
  return new Date(ms).toISOString().split('T')[0]
}

export async function GET(req: NextRequest) {
  const sb = getSupabase()
  const days = parseInt(req.nextUrl.searchParams.get('days') ?? '5')

  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  const cutoffStr = cutoff.toISOString().split('T')[0]

  const { data: creds, error: credsErr } = await sb
    .from('model_credentials')
    .select('model_name, linked_model_name, platform, fansly_token')
    .in('platform', ['fansly_1st', 'fansly_2nd', 'fansly_3rd'])
    .eq('active', true)
    .not('fansly_token', 'is', null)

  if (credsErr) return Response.json({ error: credsErr.message }, { status: 500 })
  if (!creds?.length) return Response.json({ ok: true, synced: [], message: 'No Fansly tokens configured' })

  const synced: string[] = []
  const errors: string[] = []

  for (const cred of creds) {
    const modelName = cred.linked_model_name || cred.model_name
    const platform  = cred.platform as string
    const token     = cred.fansly_token as string

    try {
      const transactions: Array<{ transactionId: string; amount: number; type: number; createdAt: number }> = []
      const seen = new Set<string>()
      let offset = 0
      let stopPaging = false

      while (!stopPaging) {
        const url = `https://apiv3.fansly.com/api/v1/account/wallets/earnings/transactions?before=&after=&limit=10&offset=${offset}&ngsw-bypass=true`
        const res = await fetch(url, {
          headers: {
            'authorization': token,
            'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36',
          },
        })

        if (!res.ok) {
          const msg = res.status === 401
            ? `token expired or invalid (${res.status})`
            : `API error ${res.status}`
          errors.push(`${modelName} (${platform}): ${msg}`)
          stopPaging = true
          break
        }

        const json = await res.json()
        const txns: typeof transactions = json?.response?.data ?? []
        if (!txns.length) break

        for (const tx of txns) {
          if (!tx.transactionId || seen.has(tx.transactionId) || !tx.amount) continue
          const date = getDateStr(tx.createdAt)
          if (date < cutoffStr) { stopPaging = true; break }
          seen.add(tx.transactionId)
          transactions.push(tx)
        }

        if (txns.length < 10) break
        offset += 10
      }

      if (!transactions.length) continue

      // Group by date
      const byDate: Record<string, { tips: number; media: number; subscriptions: number }> = {}
      for (const tx of transactions) {
        const date = getDateStr(tx.createdAt)
        if (!byDate[date]) byDate[date] = { tips: 0, media: 0, subscriptions: 0 }
        const gross    = parseFloat((toUSD(tx.amount) / 0.8).toFixed(2))
        const category = TX_TYPES[tx.type] ?? 'media'
        if (category === 'tip')          byDate[date].tips          += gross
        else if (category === 'subscription') byDate[date].subscriptions += gross
        else                             byDate[date].media         += gross
      }

      const rows = Object.entries(byDate).map(([date, d]) => ({
        date,
        model_name:           modelName,
        platform,
        tips_gross:           parseFloat(d.tips.toFixed(2)),
        message_gross:        parseFloat(d.media.toFixed(2)),
        subscription_gross:   parseFloat(d.subscriptions.toFixed(2)),
        total_earnings_gross: parseFloat((d.tips + d.media + d.subscriptions).toFixed(2)),
        posts_gross:          0,
        refund_gross:         0,
        new_fans:             0,
        active_fans:          0,
      }))

      const dates = rows.map(r => r.date)
      await sb.from('revenue_daily').delete()
        .in('date', dates).eq('model_name', modelName).eq('platform', platform)

      const { error: insErr } = await sb.from('revenue_daily').insert(rows)
      if (insErr) errors.push(`${modelName} (${platform}): ${insErr.message}`)
      else        synced.push(`${modelName} (${platform}): ${rows.length} days`)

    } catch (e) {
      errors.push(`${modelName} (${platform}): ${(e as Error).message}`)
    }
  }

  return Response.json({ ok: true, synced, errors })
}
