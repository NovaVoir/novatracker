import { NextRequest } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const sb           = getSupabaseAdmin()
  const staffFilter  = req.nextUrl.searchParams.get('staff')
  let query = sb.from('ig_accounts').select('*').order('created_at', { ascending: false })
  if (staffFilter) query = query.eq('staff_username', staffFilter)
  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ accounts: data ?? [] })
}

export async function POST(req: NextRequest) {
  const sb   = getSupabaseAdmin()
  const body = await req.json()
  const {
    staff_username, model_name, container_number,
    email, username, password, stage, date_created, notes,
  } = body
  const { data, error } = await sb
    .from('ig_accounts')
    .insert({
      staff_username,
      model_name:       model_name       || null,
      container_number: container_number || null,
      email:            email            || null,
      username:         username         || null,
      password:         password         || null,
      stage:            stage            || 'Day 1 — Created',
      date_created:     date_created     || null,
      notes:            notes            || null,
    })
    .select()
    .single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ account: data }, { status: 201 })
}

export async function PUT(req: NextRequest) {
  const sb          = getSupabaseAdmin()
  const body        = await req.json()
  const { id, ...rest } = body
  if (!id) return Response.json({ error: 'id required' }, { status: 400 })
  const { data, error } = await sb
    .from('ig_accounts')
    .update({ ...rest, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ account: data })
}

export async function DELETE(req: NextRequest) {
  const sb = getSupabaseAdmin()
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return Response.json({ error: 'id required' }, { status: 400 })
  const { error } = await sb.from('ig_accounts').delete().eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
