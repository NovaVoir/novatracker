import { NextRequest } from 'next/server'
import { createHash } from 'crypto'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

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

// Fansly requires client-id / client-check / client-ts headers on all API calls.
// Without them the API returns 200 OK but with empty or null data.
const FANSLY_CLIENT_ID = '0d3633c7-70f9-4291-a0f3-e95b68b89572'

function fanslyHeaders(token: string): Record<string, string> {
  const ts = Date.now().toString()
  const check = createHash('md5')
    .update(FANSLY_CLIENT_ID.replace(/-/g, '').toLowerCase() + ts + '0200000')
    .digest('hex')
  return {
    'authorization':      token,
    'fansly-client-id':   FANSLY_CLIENT_ID,
    'fansly-client-ts':   ts,
    'fansly-client-check': check,
    'origin':  'https://fansly.com',
    'referer': 'https://fansly.com/',
    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  }
}

export async function GET(req: NextRequest) {
  const sb = getSupabase()
  const days = parseInt(req.nextUrl.searchParams.get('days') ?? '7')

  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  const cutoffStr = cutoff.toISOString().split('T')[0]

  const { data: accts, error: acctsErr } = await sb
    .from('accounts')
    .select('id, platform, persona_name, fansly_token, creators(name)')
    .in('platform', ['fansly_1st', 'fansly_2nd', 'fansly_3rd'])
    .eq('active', true)
    .not('fansly_token', 'is', null)

  if (acctsErr) return Response.json({ error: acctsErr.message }, { status: 500 })
  if (!accts?.length) return Response.json({ ok: true, synced: [], errors: [], message: 'No Fansly tokens configured' })

  const synced: string[] = []
  const errors: string[] = []

  for (const acct of accts) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const creatorName = (acct.creators as any)?.name ?? acct.persona_name ?? 'Unknown'
    const modelName = creatorName
    const platform  = acct.platform as string
    const token     = acct.fansly_token as string

    try {
      const transactions: Array<{ transactionId: string; amount: number; type: number; createdAt: number }> = []
      const seen = new Set<string>()
      let offset = 0
      let stopPaging = false

      while (!stopPaging) {
        const url = `https://apiv3.fansly.com/api/v1/account/wallets/earnings/transactions?before=&after=&limit=10&offset=${offset}&ngsw-bypass=true`
        const res = await fetch(url, { headers: fanslyHeaders(token) })

        if (!res.ok) {
          const body = await res.text().catch(() => '')
          const msg = res.status === 401
            ? `token expired or invalid (401)`
            : `API error ${res.status}: ${body.slice(0, 200)}`
          errors.push(`${modelName} (${platform}): ${msg}`)
          stopPaging = true
          break
        }

        const json = await res.json()

        // Fansly may wrap data differently depending on the endpoint version
        const txns: typeof transactions =
          json?.response?.data ??
          json?.data ??
          json?.response ??
          []

        if (!Array.isArray(txns) || !txns.length) {
          // If we got a response but no transactions, log what we got for debugging
          if (offset === 0) {
            console.log(`[fansly sync] ${modelName} (${platform}) page 0 response keys:`, Object.keys(json ?? {}))
            if (json?.response != null) console.log(`[fansly sync] response keys:`, Object.keys(json.response))
          }
          break
        }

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

      if (!transactions.length) {
        synced.push(`${modelName} (${platform}): 0 transactions in window`)
        continue
      }

      // Group by date
      const byDate: Record<string, { tips: number; media: number; subscriptions: number }> = {}
      for (const tx of transactions) {
        const date = getDateStr(tx.createdAt)
        if (!byDate[date]) byDate[date] = { tips: 0, media: 0, subscriptions: 0 }
        const gross    = parseFloat((toUSD(tx.amount) / 0.8).toFixed(2))
        const category = TX_TYPES[tx.type] ?? 'media'
        if (category === 'tip')               byDate[date].tips          += gross
        else if (category === 'subscription') byDate[date].subscriptions += gross
        else                                  byDate[date].media         += gross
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
