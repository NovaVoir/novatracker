import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('creators')
    .select('*, accounts(*)')
    .order('name', { ascending: true })
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ creators: data || [] })
}

export async function POST(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json()
  const { name, status = 'active', type = 'salary', salary_amount, salary_frequency, salary_day, infloww_name, photo_url, color = '#888888', notes, start_date } = body
  if (!name) return Response.json({ error: 'name is required' }, { status: 400 })

  const { data, error } = await sb
    .from('creators')
    .insert({ name, status, type, salary_amount: salary_amount || null, salary_frequency: salary_frequency || null, salary_day: salary_day || null, infloww_name: infloww_name || null, photo_url: photo_url || null, color, notes: notes || null, start_date: start_date || null, onboarding_triggered: false })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ creator: data }, { status: 201 })
}

export async function PUT(req: NextRequest) {
  const sb = getSupabase()
  const { id, ...rest } = await req.json()
  if (!id) return Response.json({ error: 'id is required' }, { status: 400 })

  const { data, error } = await sb.from('creators').update(rest).eq('id', id).select().single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ creator: data })
}

export async function DELETE(req: NextRequest) {
  const sb = getSupabase()
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return Response.json({ error: 'id is required' }, { status: 400 })

  const { error } = await sb.from('creators').delete().eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
