import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

export async function PUT(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json() as { creator_name: string; image_index: number; image_url: string }
  const { error } = await sb.from('promotions_images')
    .upsert({ creator_name: body.creator_name, image_index: body.image_index, image_url: body.image_url }, { onConflict: 'creator_name,image_index' })
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const sb = getSupabase()
  const { creator_name, image_index } = await req.json() as { creator_name: string; image_index: number }
  const { error } = await sb.from('promotions_images').delete().eq('creator_name', creator_name).eq('image_index', image_index)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
