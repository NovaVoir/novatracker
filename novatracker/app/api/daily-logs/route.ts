import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = request.nextUrl
  const model = searchParams.get('model')

  let query = sb.from('daily_logs').select('*').order('date', { ascending: false })
  if (model && model !== 'All Models') query = query.eq('model', model)

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ data: data || [] })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { data, error } = await sb.from('daily_logs').insert(body).select().single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ data })
}
