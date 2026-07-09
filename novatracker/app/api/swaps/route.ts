import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = request.nextUrl
  const model = searchParams.get('model')

  let query = sb.from('swaps').select('*').order('created_at', { ascending: false })
  if (model && model !== 'All Models') query = query.eq('model', model)

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ data: data || [] }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { data, error } = await sb.from('swaps').insert(body).select().single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ data })
}

export async function PUT(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { id, ...rest } = body
  const { data, error } = await sb.from('swaps').update(rest).eq('id', id).select().single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ data })
}

export async function DELETE(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = request.nextUrl
  const id = searchParams.get('id')
  if (!id) return Response.json({ error: 'Missing id' }, { status: 400 })
  const { error } = await sb.from('swaps').delete().eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ success: true })
}
