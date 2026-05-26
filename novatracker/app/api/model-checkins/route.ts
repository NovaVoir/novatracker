import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const model_id = request.nextUrl.searchParams.get('model_id')

  if (!model_id) return Response.json({ error: 'model_id is required' }, { status: 400 })

  const { data, error } = await sb
    .from('model_checkins')
    .select('*')
    .eq('model_id', model_id)
    .order('date', { ascending: false })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ checkins: data })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { model_id, date, notes, has_issue } = body

  if (!model_id) return Response.json({ error: 'model_id is required' }, { status: 400 })

  const { data, error } = await sb
    .from('model_checkins')
    .insert({
      model_id,
      date: date || new Date().toISOString().slice(0, 10),
      notes: notes || null,
      has_issue: has_issue || false,
    })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })

  // Update last_checkin on the model
  await sb
    .from('models')
    .update({ last_checkin: date || new Date().toISOString().slice(0, 10) })
    .eq('id', model_id)

  return Response.json({ checkin: data }, { status: 201 })
}
