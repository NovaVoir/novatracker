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

const FANSLY_CLIENT_ID = '0d3633c7-70f9-4291-a0f3-e95b68b89572'

function clientHeaders(token?: string): Record<string, string> {
  const ts    = Date.now().toString()
  const check = createHash('md5')
    .update(FANSLY_CLIENT_ID.replace(/-/g, '').toLowerCase() + ts + '0200000')
    .digest('hex')
  const h: Record<string, string> = {
    'fansly-client-id':    FANSLY_CLIENT_ID,
    'fansly-client-ts':    ts,
    'fansly-client-check': check,
    'content-type':        'application/json',
    'origin':              'https://fansly.com',
    'referer':             'https://fansly.com/',
    'user-agent':          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  }
  if (token) h['authorization'] = token
  return h
}

// Login with email+password, return a fresh token or throw
async function loginFansly(email: string, password: string): Promise<string> {
  const res = await fetch('https://apiv3.fansly.com/api/v1/account/login', {
    method:  'POST',
    headers: clientHeaders(),
    body:    JSON.stringify({ loginIdentifier: email, password, deviceId: FANSLY_CLIENT_ID }),
  })

  const json = await res.json().catch(() => null)

  if (!res.ok || !json?.success) {
    const detail = json?.error?.details ?? json?.error?.message ?? `HTTP ${res.status}`
    throw new Error(`login failed: ${detail}`)
  }

  const token = json?.response?.token ?? json?.response?.authToken ?? json?.token
  if (!token) throw new Error('login succeeded but no token in response')
  return token as string
}

// Fetch transactions using a token; returns null if the token is expired (401)
async function fetchTransactions(
  token: string,
  cutoffStr: string,
): Promise<Array<{ transactionId: string; amount: number; type: number; createdAt: number }> | null> {
  const transactions: Array<{ transactionId: string; amount: number; type: number; createdAt: number }> = []
  const seen = new Set<string>()
  let offset = 0

  while (true) {
    const url = `https://apiv3.fansly.com/api/v1/account/wallets/earnings/transactions?before=&after=&limit=10&offset=${offset}&ngsw-bypass=true`
    const res = await fetch(url, { headers: clientHeaders(token) })

    if (res.status === 401) return null   // signal caller to re-login

    if (!res.ok) throw new Error(`API error ${res.status}`)

    const json = await res.json()
    const txns: typeof transactions =
      json?.response?.data ?? json?.data ?? (Array.isArray(json?.response) ? json.response : [])

    if (!Array.isArray(txns) || !txns.length) break

    let stop = false
    for (const tx of txns) {
      if (!tx.transactionId || seen.has(tx.transactionId) || !tx.amount) continue
      const date = getDateStr(tx.createdAt)
      if (date < cutoffStr) { stop = true; break }
      seen.add(tx.transactionId)
      transactions.push(tx)
    }

    if (stop || txns.length < 10) break
    offset += 10
  }

  return transactions
}

export async function GET(req: NextRequest) {
  const sb   = getSupabase()
  const days = parseInt(req.nextUrl.searchParams.get('days') ?? '7')

  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  const cutoffStr = cutoff.toISOString().split('T')[0]

  // Fetch all active Fansly accounts — including those without a token (we'll login for them)
  const { data: accts, error: acctsErr } = await sb
    .from('accounts')
    .select('id, platform, persona_name, fansly_token, email, password, creators(name)')
    .in('platform', ['fansly_1st', 'fansly_2nd', 'fansly_3rd'])
    .eq('active', true)

  if (acctsErr) return Response.json({ error: acctsErr.message }, { status: 500 })
  if (!accts?.length) return Response.json({ ok: true, synced: [], errors: [], message: 'No active Fansly accounts found' })

  const synced: string[] = []
  const errors: string[] = []

  for (const acct of accts) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const creatorName = (acct.creators as any)?.name ?? acct.persona_name ?? 'Unknown'
    const modelName   = creatorName
    const platform    = acct.platform as string
    const email       = acct.email as string | null
    const password    = acct.password as string | null
    let   token       = acct.fansly_token as string | null

    // Skip accounts with no token AND no credentials — nothing we can do
    if (!token && (!email || !password)) {
      errors.push(`${modelName} (${platform}): no token and no credentials stored`)
      continue
    }

    try {
      // 1. Try stored token; if expired or missing, login to get a fresh one
      let transactions = token ? await fetchTransactions(token, cutoffStr) : null

      if (transactions === null) {
        // Token expired or not stored — login with credentials
        if (!email || !password) {
          errors.push(`${modelName} (${platform}): token expired and no credentials stored to re-login`)
          continue
        }
        token = await loginFansly(email, password)
        // Save the fresh token so we don't have to login every time
        await sb.from('accounts').update({ fansly_token: token }).eq('id', acct.id)
        // Now fetch with the fresh token
        transactions = await fetchTransactions(token, cutoffStr)
      }

      if (!transactions?.length) {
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
