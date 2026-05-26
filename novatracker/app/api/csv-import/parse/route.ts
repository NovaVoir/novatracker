import { NextRequest } from 'next/server'
import * as XLSX from 'xlsx'

export const runtime = 'nodejs'

const CREATOR_MAP: Record<string, string> = {
  'Sabrina Sweeney': 'Sabrina',
  'Olivia Chandler': 'Olivia',
  'Yasmin Yoyo': 'Yasmin',
  'Rosa Brooks': 'Rosa',
  'Emily Cuddly': 'Emily',
  'Lily Shaw': 'Lily',
  'Mia Gray': 'Mia',
  'Julia Harper': 'Julia',
  'Luna Ivy': 'Luna',
}

function parseNum(val: unknown): number {
  if (val == null) return 0
  const s = String(val).replace(/[$,\s]/g, '')
  const n = parseFloat(s)
  return isNaN(n) ? 0 : n
}

function parseInt2(val: unknown): number {
  if (val == null) return 0
  const s = String(val).replace(/[$,\s]/g, '')
  const n = parseInt(s, 10)
  return isNaN(n) ? 0 : n
}

function parseDate(val: unknown): string {
  if (val == null) return ''
  const s = String(val).trim()
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})/)
  if (isoMatch) return isoMatch[1]
  const ukMatch = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/)
  if (ukMatch) return `${ukMatch[3]}-${ukMatch[2]}-${ukMatch[1]}`
  return s.slice(0, 10)
}

function parseOFDate(val: unknown): string {
  if (!val) return ''
  const s = String(val).trim()
  // "May 16, 20264:40 am" — year runs directly into time, extract date portion only
  const m = s.match(/^([A-Za-z]+ \d+,\s*\d{4})/)
  if (!m) return ''
  const d = new Date(m[1])
  if (isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

function categoriseOF(desc: string): 'subscription' | 'tips' | 'messages' | 'posts' | 'refund' {
  const d = desc.toLowerCase()
  if (d.includes('subscription')) return 'subscription'
  if (d.includes('tip')) return 'tips'
  if (d.includes('post purchase')) return 'posts'
  if (d.includes('refund') || d.includes('chargeback')) return 'refund'
  return 'messages'
}

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  const platform = (formData.get('platform') as string) || 'onlyfans_main'
  const modelOverride = (formData.get('model') as string) || null

  if (!file) return Response.json({ error: 'No file provided' }, { status: 400 })

  const buffer = Buffer.from(await file.arrayBuffer())

  let rows: Record<string, unknown>[]
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' })
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    rows = XLSX.utils.sheet_to_json(sheet, { raw: false }) as Record<string, unknown>[]
  } catch {
    return Response.json({ error: 'Could not parse file. Ensure it is a valid .xlsx or .csv.' }, { status: 400 })
  }

  // Remove blank trailing rows
  rows = rows.filter(r => Object.values(r).some(v => String(v ?? '').trim()))
  if (!rows.length) return Response.json({ error: 'File is empty.' }, { status: 400 })

  const headers = Object.keys(rows[0])

  // ── OnlyFans direct earnings export ─────────────────────────────────────────
  const isOFEarnings = headers.includes('Gross Amount') && headers.includes('Description')

  if (isOFEarnings) {
    if (!modelOverride) {
      return Response.json({ error: 'Please select a model before importing this file.', needsModel: true }, { status: 400 })
    }

    // Aggregate transactions → daily totals
    const daily = new Map<string, {
      subscription_gross: number; tips_gross: number; message_gross: number
      posts_gross: number; refund_gross: number; total_earnings_gross: number
    }>()

    for (const row of rows) {
      const date = parseOFDate(row['Date'])
      if (!date) continue
      const gross = parseNum(row['Gross Amount'])
      const desc = String(row['Description'] ?? '')
      const cat = categoriseOF(desc)
      if (!daily.has(date)) daily.set(date, { subscription_gross: 0, tips_gross: 0, message_gross: 0, posts_gross: 0, refund_gross: 0, total_earnings_gross: 0 })
      const d = daily.get(date)!
      if (cat === 'subscription') d.subscription_gross += gross
      else if (cat === 'tips') d.tips_gross += gross
      else if (cat === 'posts') d.posts_gross += gross
      else if (cat === 'refund') d.refund_gross += gross
      else d.message_gross += gross
      d.total_earnings_gross += gross
    }

    const parsed = Array.from(daily.entries()).map(([date, totals]) => ({
      date,
      model_name: modelOverride,
      platform,
      ...totals,
      new_fans: 0,
      active_fans: 0,
    }))

    const dates = parsed.map(r => r.date).sort()
    return Response.json({
      rows: parsed,
      total: parsed.length,
      models: [modelOverride],
      dateRange: dates.length ? `${dates[0]} to ${dates[dates.length - 1]}` : '',
      unmatched: [],
      format: 'of_earnings',
    })
  }

  // ── Infloww format ───────────────────────────────────────────────────────────
  const hasInflowwFormat =
    headers.some(h => h.includes('Date/Time')) &&
    headers.some(h => h.toLowerCase().includes('creator')) &&
    headers.some(h => h.includes('Total earnings Gross'))

  if (!hasInflowwFormat) {
    return Response.json({
      error: 'Format not recognised. Upload an Infloww Creator Statistics export, or an OnlyFans Earnings Export (.csv with Date, Gross Amount, Description columns).',
    }, { status: 400 })
  }

  const dateCol = headers.find(h => h.includes('Date/Time')) ?? ''
  const creatorCol = headers.find(h => h.toLowerCase().includes('creator')) ?? ''
  const totalCol = headers.find(h => h.includes('Total earnings Gross')) ?? ''
  const subsCol = headers.find(h => h.includes('Subscription Gross')) ?? ''
  const tipsCol = headers.find(h => h.includes('Tips Gross')) ?? ''
  const msgCol = headers.find(h => h.includes('Message Gross')) ?? ''
  const postsCol = headers.find(h => h.includes('Posts Gross')) ?? ''
  const refundCol = headers.find(h => h.includes('Refund Gross')) ?? ''
  const newFansCol = headers.find(h => h.includes('New fans')) ?? ''
  const activeFansCol = headers.find(h => h.includes('Active fans')) ?? ''

  const parsed: Record<string, unknown>[] = []
  const unmatched = new Set<string>()

  for (const row of rows) {
    const rawCreator = String(row[creatorCol] ?? '').trim()
    const modelName = modelOverride || CREATOR_MAP[rawCreator]
    if (!modelName) {
      if (rawCreator) unmatched.add(rawCreator)
      continue
    }
    const dateStr = parseDate(row[dateCol])
    if (!dateStr) continue

    parsed.push({
      date: dateStr,
      model_name: modelName,
      platform,
      subscription_gross: parseNum(row[subsCol]),
      tips_gross: parseNum(row[tipsCol]),
      message_gross: parseNum(row[msgCol]),
      posts_gross: postsCol ? parseNum(row[postsCol]) : 0,
      refund_gross: refundCol ? parseNum(row[refundCol]) : 0,
      total_earnings_gross: parseNum(row[totalCol]),
      new_fans: parseInt2(row[newFansCol]),
      active_fans: parseInt2(row[activeFansCol]),
    })
  }

  const models = Array.from(new Set(parsed.map(r => (r as Record<string, string>).model_name)))
  const dates = parsed.map(r => (r as Record<string, string>).date).sort()
  const dateRange = dates.length ? `${dates[0]} to ${dates[dates.length - 1]}` : ''

  return Response.json({
    rows: parsed,
    total: parsed.length,
    models,
    dateRange,
    unmatched: Array.from(unmatched),
    format: 'infloww',
  })
}
