import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()
  const allRows = []
  const PAGE = 1000
  let from = 0

  while (true) {
    const { data, error } = await sb
      .from('chatter_daily')
      .select('*')
      .order('date', { ascending: true })
      .range(from, from + PAGE - 1)

    if (error) return Response.json({ error: error.message }, { status: 500 })
    if (!data || data.length === 0) break
    allRows.push(...data)
    if (data.length < PAGE) break
    from += PAGE
  }

  return Response.json({ rows: allRows })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { rows } = body as { rows: Record<string, unknown>[] }

  if (!rows || !Array.isArray(rows)) {
    return Response.json({ error: 'rows required' }, { status: 400 })
  }

  // Deduplicate by (employee_name, date) — last write wins
  const deduped = new Map<string, Record<string, unknown>>()
  for (const row of rows) {
    const key = `${row.employee_name}|||${row.date}`
    deduped.set(key, row)
  }
  const uniqueRows = Array.from(deduped.values())

  const BATCH = 500
  let imported = 0
  const errors: string[] = []

  for (let i = 0; i < uniqueRows.length; i += BATCH) {
    const batch = uniqueRows.slice(i, i + BATCH)
    const { error } = await sb.from('chatter_daily').upsert(batch, {
      onConflict: 'employee_name,date',
      ignoreDuplicates: false,
    })
    if (error) errors.push(error.message)
    else imported += batch.length
  }

  return Response.json({ imported, total_unique: uniqueRows.length, errors })
}

export async function DELETE(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = new URL(request.url)
  const name = searchParams.get('employee')

  if (!name) return Response.json({ error: 'employee param required' }, { status: 400 })

  const { error } = await sb.from('chatter_daily').delete().eq('employee_name', name)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
