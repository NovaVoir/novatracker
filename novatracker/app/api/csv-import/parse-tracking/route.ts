import { NextRequest } from 'next/server'
import * as XLSX from 'xlsx'

export const runtime = 'nodejs'

const MODELS = ['Sabrina', 'Emily', 'Julia', 'Lily', 'Luna', 'Mia', 'Olivia', 'Rosa', 'Yasmin', 'Rina', 'Yasmin Shami', 'Madison', 'Rose', 'Ami', 'Amira', 'Rosie']

function detectModel(link: string): string | null {
  const u = link.toLowerCase()
  for (const m of MODELS) {
    if (u.includes(m.toLowerCase())) return m
  }
  return null
}

function categorise(link: string): string {
  const u = link.toUpperCase()
  if (u.includes('GG SWAP') || u.includes('GG-SWAP') || u.startsWith('GG SWAP')) return 'GG Swap'
  if (u.includes('💰GG-') || (u.includes('GG-') && !u.includes('GG SWAP'))) return 'Paid GG'
  if (u.includes('ONLYFINDER')) return 'Paid Ads (OnlyFinder)'
  if (u.includes('REDDIT') || u.startsWith('RDT') || u.includes(' RDT')) return 'Paid Ads (Reddit Ads)'
  if (u.includes('META')) return 'Paid Ads (Meta Ads)'
  return 'Miscellaneous'
}

function parseNum(val: unknown): number {
  if (val == null) return 0
  const s = String(val).replace(/[$,\s%]/g, '')
  const n = parseFloat(s)
  return isNaN(n) ? 0 : n
}

function parseInflowwDate(val: unknown): string {
  if (!val) return ''
  const s = String(val).trim()
  const d = new Date(s)
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10)
  return s.slice(0, 10)
}

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return Response.json({ error: 'No file provided' }, { status: 400 })

  const buffer = Buffer.from(await file.arrayBuffer())

  const allRows: Record<string, unknown>[] = []
  let isInfloww = false
  let isStandard = false

  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' })

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName]
      const sheetRows = XLSX.utils.sheet_to_json(sheet, { raw: false }) as Record<string, unknown>[]
      if (!sheetRows.length) continue

      // Detect model from the sheet name (e.g. "Lily 🍑(238...)" → "Lily")
      const sheetModel = MODELS.find(m => sheetName.toLowerCase().startsWith(m.toLowerCase())) ?? null

      const headers = Object.keys(sheetRows[0])
      if (headers.some(h => h === 'Tracking link') && headers.some(h => h === 'Subs')) {
        isInfloww = true
        allRows.push(...sheetRows.map(r => ({ ...r, _sheet_model: sheetModel })))
      } else if (headers.includes('tracking_link')) {
        isStandard = true
        allRows.push(...sheetRows.map(r => ({ ...r, _sheet_model: sheetModel })))
      }
    }
  } catch {
    return Response.json({ error: 'Could not parse file.' }, { status: 400 })
  }

  if (!allRows.length) {
    return Response.json({ error: 'File is empty or no recognised sheets found.' }, { status: 400 })
  }

  if (!isInfloww && !isStandard) {
    return Response.json({
      error: 'Unrecognised format. Expected an Infloww tracking export (with "Tracking link" and "Subs" columns) or the NovaTracker template (with "tracking_link" column).',
    }, { status: 400 })
  }

  const parsed = allRows.map(row => {
    let trackingLink: string
    let subs_received: number
    let amount_spent: number
    let start_date: string
    let partner_or_provider: string

    if (isInfloww) {
      trackingLink = String(row['Tracking link'] ?? '').trim()
      subs_received = parseNum(row['Subs'])
      amount_spent = parseNum(row['Promo cost'])
      start_date = parseInflowwDate(row['Date created'])
      partner_or_provider = trackingLink
    } else {
      trackingLink = String(row['tracking_link'] ?? '').trim()
      subs_received = parseNum(row['subs_received'])
      amount_spent = parseNum(row['amount_spent'])
      start_date = String(row['start_date'] ?? '')
      partner_or_provider = String(row['partner_or_provider'] ?? '')
    }

    if (!trackingLink) return null

    return {
      tracking_link: trackingLink,
      subs_received,
      subs_delivered: parseNum(row['subs_delivered']),
      subs_agreed_receive: parseNum(row['subs_agreed_receive']),
      subs_agreed_deliver: parseNum(row['subs_agreed_deliver']),
      partner_or_provider,
      amount_spent,
      start_date,
      page_size: String(row['page_size'] ?? ''),
      status: String(row['status'] ?? 'active'),
      clicks: isInfloww ? parseNum(row['Clicks']) : parseNum(row['clicks']),
      subscription_cvr: isInfloww ? String(row['Subscription CVR'] ?? '') : String(row['subscription_cvr'] ?? ''),
      earnings: isInfloww ? parseNum(row['Earnings']) : parseNum(row['earnings']),
      spending_cvr: isInfloww ? String(row['Spending CVR'] ?? '') : String(row['spending_cvr'] ?? ''),
      fans_who_spent: isInfloww ? parseNum(row['Fans who spent']) : parseNum(row['fans_who_spent']),
      profit: isInfloww ? parseNum(row['Profit']) : parseNum(row['profit']),
      cpc: isInfloww ? parseNum(row['CPC']) : parseNum(row['cpc']),
      epc: isInfloww ? parseNum(row['EPC']) : parseNum(row['epc']),
      cps: isInfloww ? parseNum(row['CPS']) : parseNum(row['cps']),
      aeps: isInfloww ? parseNum(row['AEPS']) : parseNum(row['aeps']),
      roi: isInfloww ? String(row['ROI'] ?? '') : String(row['roi'] ?? ''),
      source: isInfloww ? String(row['Source'] ?? row['Tag'] ?? '') : String(row['source'] ?? ''),
      _destination: categorise(trackingLink),
      _detected_model: (row['_sheet_model'] as string | null) ?? detectModel(trackingLink),
    }
  }).filter(Boolean)

  const undetected = parsed.filter(r => !r!._detected_model).length

  return Response.json({
    rows: parsed,
    total: parsed.length,
    undetected,
    format: isInfloww ? 'infloww' : 'standard',
  })
}
