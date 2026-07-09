import { NextRequest } from 'next/server'
import * as XLSX from 'xlsx'

export const runtime = 'nodejs'

function parseNum(val: unknown): number {
  if (val == null || val === '' || val === '-') return 0
  const s = String(val).replace(/[$,%\s]/g, '')
  const n = parseFloat(s)
  return isNaN(n) ? 0 : n
}

function parseInt2(val: unknown): number {
  if (val == null || val === '' || val === '-') return 0
  const s = String(val).replace(/[$,\s]/g, '')
  const n = parseInt(s, 10)
  return isNaN(n) ? 0 : n
}

function parseDate(dateRange: string): string | null {
  const m = String(dateRange ?? '').match(/^(\d{4}-\d{2}-\d{2})/)
  return m ? m[1] : null
}

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return Response.json({ error: 'No file provided' }, { status: 400 })

  const buffer = Buffer.from(await file.arrayBuffer())
  let workbook: XLSX.WorkBook
  try {
    workbook = XLSX.read(buffer, { type: 'buffer' })
  } catch {
    return Response.json({ error: 'Could not parse file. Ensure it is a valid .xlsx.' }, { status: 400 })
  }

  const sheetName = workbook.SheetNames.find(n => n.toLowerCase().includes('time and employee'))
  if (!sheetName) {
    return Response.json({ error: 'Sheet "By time and employee" not found in this file. Ensure you are uploading the Infloww Employee Statistics export.' }, { status: 400 })
  }

  const sheet = workbook.Sheets[sheetName]
  const rawRows = XLSX.utils.sheet_to_json(sheet, { raw: false }) as Record<string, unknown>[]

  // Aggregate by (employee_name, date) — sheet has one row per creator per chatter per day
  type Agg = {
    employee_name: string; date: string
    sales: number; ppv_sales: number; tips: number; direct_message_sales: number
    direct_messages_sent: number; direct_ppvs_sent: number; ppvs_unlocked: number
    fans_chatted: number; fans_who_spent: number; character_count: number
  }
  const agg = new Map<string, Agg>()
  const employees = new Set<string>()

  for (const r of rawRows) {
    const employee_name = String(r['Employees'] ?? '').trim()
    if (!employee_name) continue

    const date = parseDate(String(r['Date/Time Europe/London'] ?? ''))
    if (!date) continue

    const sales               = parseNum(r['Sales'])
    const direct_messages_sent = parseInt2(r['Direct messages sent'])
    const fans_chatted        = parseInt2(r['Fans chatted'])

    if (sales === 0 && direct_messages_sent === 0 && fans_chatted === 0) continue

    const key = `${employee_name}|||${date}`
    const existing = agg.get(key)
    if (existing) {
      existing.sales                += sales
      existing.ppv_sales            += parseNum(r['PPV sales'])
      existing.tips                 += parseNum(r['Tips'])
      existing.direct_message_sales += parseNum(r['Direct message sales'])
      existing.direct_messages_sent += direct_messages_sent
      existing.direct_ppvs_sent     += parseInt2(r['Direct PPVs sent'])
      existing.ppvs_unlocked        += parseInt2(r['PPVs unlocked'])
      existing.fans_chatted         += fans_chatted
      existing.fans_who_spent       += parseInt2(r['Fans who spent money'])
      existing.character_count      += parseInt2(r['Character count'])
    } else {
      employees.add(employee_name)
      agg.set(key, {
        employee_name,
        date,
        sales,
        ppv_sales:            parseNum(r['PPV sales']),
        tips:                 parseNum(r['Tips']),
        direct_message_sales: parseNum(r['Direct message sales']),
        direct_messages_sent,
        direct_ppvs_sent:     parseInt2(r['Direct PPVs sent']),
        ppvs_unlocked:        parseInt2(r['PPVs unlocked']),
        fans_chatted,
        fans_who_spent:       parseInt2(r['Fans who spent money']),
        character_count:      parseInt2(r['Character count']),
      })
    }
  }

  const rows = Array.from(agg.values())

  return Response.json({
    rows,
    total: rows.length,
    employees: Array.from(employees).sort(),
  })
}
