import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const sb    = getSupabase()
  const month = req.nextUrl.searchParams.get('month')
  if (month) {
    const { data, error } = await sb.from('promotions_tasks').select('*')
      .gte('date', `${month}-01`).lte('date', `${month}-31`)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json(data ?? [])
  }
  const date = req.nextUrl.searchParams.get('date') ?? new Date().toISOString().slice(0, 10)
  const { data, error } = await sb.from('promotions_tasks').select('*').eq('date', date)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

export async function POST(req: NextRequest) {
  const sb   = getSupabase()
  const body = await req.json() as { date: string; promoter: string; feed_post_done?: boolean; mass_message_done?: boolean }
  const { error } = await sb.from('promotions_tasks').upsert(
    { date: body.date, promoter: body.promoter, feed_post_done: body.feed_post_done ?? false, mass_message_done: body.mass_message_done ?? false, updated_at: new Date().toISOString() },
    { onConflict: 'date,promoter' }
  )
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
