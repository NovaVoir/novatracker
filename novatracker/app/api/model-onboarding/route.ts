import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const model_id = request.nextUrl.searchParams.get('model_id')
  const platform = request.nextUrl.searchParams.get('platform')
  if (!model_id) return Response.json({ error: 'model_id required' }, { status: 400 })

  let query = sb.from('model_onboarding').select('*').eq('model_id', model_id)
  if (platform) query = query.eq('platform', platform)

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ onboarding: data })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { model_id, platform, checklist_items } = body

  const allChecked = Object.values(checklist_items as Record<string, boolean>).every(Boolean)

  const { data, error } = await sb
    .from('model_onboarding')
    .upsert({
      model_id,
      platform,
      checklist_items,
      completed: allChecked,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'model_id,platform' })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })

  await sb.from('models').update({ onboarding_complete: allChecked }).eq('id', model_id)

  return Response.json({ onboarding: data })
}
