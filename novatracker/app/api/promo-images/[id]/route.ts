import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

const BUCKET = 'promo-images'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const sb = getSupabase()

  const { data: img } = await sb
    .from('promo_images')
    .select('storage_path')
    .eq('id', id)
    .single()

  if (img?.storage_path) {
    await sb.storage.from(BUCKET).remove([img.storage_path as string])
  }

  const { error } = await sb.from('promo_images').delete().eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })

  return Response.json({ success: true })
}
