import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const model_id = request.nextUrl.searchParams.get('model_id')
  const platform = request.nextUrl.searchParams.get('platform')
  const week_start = request.nextUrl.searchParams.get('week_start')
  if (!model_id) return Response.json({ error: 'model_id required' }, { status: 400 })

  let query = sb.from('model_weekly_tasks').select('*').eq('model_id', model_id)
  if (platform) query = query.eq('platform', platform)
  if (week_start) query = query.eq('week_start', week_start)
  query = query.order('week_start', { ascending: false })

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ tasks: data })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const {
    model_id, platform, week_start,
    sufficient_items, gap_descriptions, generated_content_list,
    step, lacking_areas, focus_text, ai_message,
    summary_checklist, start_date, opt_out, opt_out_reason,
  } = body

  const { data, error } = await sb
    .from('model_weekly_tasks')
    .upsert({
      model_id,
      platform,
      week_start,
      sufficient_items: sufficient_items ?? [],
      gap_descriptions: gap_descriptions ?? {},
      generated_content_list: generated_content_list ?? null,
      step: step ?? 'idle',
      lacking_areas: lacking_areas ?? [],
      focus_text: focus_text ?? null,
      ai_message: ai_message ?? null,
      summary_checklist: summary_checklist ?? null,
      start_date: start_date ?? null,
      opt_out: opt_out ?? false,
      opt_out_reason: opt_out_reason ?? null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'model_id,platform,week_start' })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ task: data })
}
