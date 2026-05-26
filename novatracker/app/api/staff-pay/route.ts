import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('staff_weekly_pay')
    .select('*')
    .order('year', { ascending: false })
    .order('week_number', { ascending: false })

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
    .from('staff_weekly_pay')
    .upsert(records, { onConflict: 'staff_name,year,week_number', count: 'exact' })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true, count })
}

export async function PATCH(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { id, ...patch } = body

  const { error } = await sb
    .from('staff_weekly_pay')
    .update(patch)
    .eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
