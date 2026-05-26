import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('staff_daily_logs')
    .select('*')
    .order('log_date', { ascending: false })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { records } = body

  if (!Array.isArray(records) || records.length === 0) {
    return Response.json({ error: 'records array required' }, { status: 400 })
  }

  const { error, count } = await sb
    .from('staff_daily_logs')
    .upsert(records, { onConflict: 'staff_name,log_date', count: 'exact' })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true, count })
}
