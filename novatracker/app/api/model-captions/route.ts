import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

// GET /api/model-captions — return all captions
export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('model_captions')
    .select('*')
    .order('model')

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

// POST /api/model-captions — upsert a single caption
export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const { model, caption_type, caption_text } = await request.json()

  if (!model || !caption_type) {
    return Response.json({ error: 'model and caption_type required' }, { status: 400 })
  }

  const { data, error } = await sb
    .from('model_captions')
    .upsert(
      { model, caption_type, caption_text: caption_text ?? '', updated_at: new Date().toISOString() },
      { onConflict: 'model,caption_type' }
    )
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}
