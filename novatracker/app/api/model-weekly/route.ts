import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const model_id = request.nextUrl.searchParams.get('model_id')
  const week_start = request.nextUrl.searchParams.get('week_start')

  if (!model_id) return Response.json({ error: 'model_id is required' }, { status: 400 })
  if (!week_start) return Response.json({ error: 'week_start is required' }, { status: 400 })

  const { data, error } = await sb
    .from('model_weekly_content')
    .select('*')
    .eq('model_id', model_id)
    .eq('week_start', week_start)
    .maybeSingle()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ weekly: data })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { model_id, week_start, status, content_items, brief_sent, due_date } = body

  if (!model_id) return Response.json({ error: 'model_id is required' }, { status: 400 })
  if (!week_start) return Response.json({ error: 'week_start is required' }, { status: 400 })

  const upsertData: Record<string, unknown> = {
    model_id,
    week_start,
    updated_at: new Date().toISOString(),
  }

  if (status !== undefined) upsertData.status = status
  if (content_items !== undefined) upsertData.content_items = content_items
  if (brief_sent !== undefined) {
    upsertData.brief_sent = brief_sent
    if (brief_sent) upsertData.brief_sent_at = new Date().toISOString()
  }
  if (due_date !== undefined) upsertData.due_date = due_date

  const { data, error } = await sb
    .from('model_weekly_content')
    .upsert(upsertData, { onConflict: 'model_id,week_start' })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ weekly: data })
}
