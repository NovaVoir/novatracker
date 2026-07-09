const BASE = 'https://openapi.infloww.com'
const OID  = process.env.INFLOWW_OID ?? '809501426974725'

function headers() {
  const key = process.env.INFLOWW_API_KEY
  if (!key) throw new Error('INFLOWW_API_KEY env var not set')
  return { Authorization: key, 'x-oid': OID, Accept: 'application/json' }
}

async function fetchAll<T>(path: string, params: Record<string, string> = {}): Promise<T[]> {
  const results: T[] = []
  let cursor: string | undefined

  while (true) {
    const sp = new URLSearchParams({ limit: '100', ...params })
    if (cursor) sp.set('cursor', cursor)

    const res = await fetch(`${BASE}${path}?${sp}`, { headers: headers(), next: { revalidate: 0 } })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new Error(`Infloww ${path} → ${res.status}: ${body}`)
    }

    const json = await res.json()
    const list: T[] = json?.data?.list ?? []
    results.push(...list)

    if (!json.hasMore) break
    cursor = json.cursor
  }

  return results
}

export interface InflowwCreator {
  id: number
  name: string
  nickName: string
  userName: string
  tagName: string
  createdTime: string
}

export interface InflowwTransaction {
  id: string
  transactionId: string
  fanId: string
  fanName: string
  createdTime: string
  type: string
  status: string
  amount: number
  fee: number
  net: number
  currency: string
}

export interface InflowwLink {
  id: string
  message: string
  type: string
  subCount: number
  subLimit: number
  subDuration: number
  discount: number
  finishedFlag: boolean
  earningsGross: number
  earningsNet: number
  payingFansCount: number
  currency: string
  createdTime: string
  expiredTime: string
  updatedTime: string
}

export function getCreators() {
  return fetchAll<InflowwCreator>('/v1/creators', { platformCode: 'OnlyFans' })
}

export function getTransactions(creatorId: number, startTime: string, endTime: string) {
  return fetchAll<InflowwTransaction>('/v1/transactions', {
    creatorId: String(creatorId),
    startTime,
    endTime,
    platformCode: 'OnlyFans',
  })
}

export function getLinks(creatorId: number, linkType: 'CAMPAIGN' | 'TRIAL' | 'TRACKING') {
  return fetchAll<InflowwLink>('/v1/links', {
    creatorId: String(creatorId),
    linkType,
    platformCode: 'OnlyFans',
  })
}

export function txTypeToField(type: string): 'subscription_gross' | 'tips_gross' | 'posts_gross' | 'refund_gross' | 'message_gross' {
  const t = type.toLowerCase()
  if (t.includes('subscription')) return 'subscription_gross'
  if (t.includes('tip'))          return 'tips_gross'
  if (t.includes('post'))         return 'posts_gross'
  if (t.includes('chargeback') || t.includes('refund')) return 'refund_gross'
  return 'message_gross'
}

export function centsToUSD(cents: number) {
  return cents / 100
}

export function tsToDate(ts: string): string {
  const ms = ts.length <= 13 ? Number(ts) : Number(ts.slice(0, 13))
  // Infloww dashboard uses UTC+01:00 (BST) — offset before extracting date
  return new Date(ms + 60 * 60 * 1000).toISOString().slice(0, 10)
}
