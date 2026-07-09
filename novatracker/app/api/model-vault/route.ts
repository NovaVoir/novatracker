import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const model_id = request.nextUrl.searchParams.get('model_id')

  if (!model_id) return Response.json({ error: 'model_id is required' }, { status: 400 })

  const { data, error } = await sb
    .from('model_content_vault')
    .select('*')
    .eq('model_id', model_id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ vault: data })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { model_id, content_type, item_count, drive_url } = body

  if (!model_id) return Response.json({ error: 'model_id is required' }, { status: 400 })
  if (!content_type) return Response.json({ error: 'content_type is required' }, { status: 400 })

  const { data, error } = await sb
    .from('model_content_vault')
    .upsert({
      model_id,
      content_type,
      item_count: item_count ?? 0,
      drive_url: drive_url || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'model_id,content_type' })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ vault_item: data })
}

export async function PATCH(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { model_id, content_type, item_count, drive_url } = body

  if (!model_id) return Response.json({ error: 'model_id is required' }, { status: 400 })
  if (!content_type) return Response.json({ error: 'content_type is required' }, { status: 400 })

  const { data, error } = await sb
    .from('model_content_vault')
    .upsert({
      model_id,
      content_type,
      item_count: item_count ?? 0,
      drive_url: drive_url || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'model_id,content_type' })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ vault_item: data })
}
