import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

const BUCKET = 'promo-images'

export async function GET(request: NextRequest) {
  const sb      = getSupabase()
  const modelId = request.nextUrl.searchParams.get('model_id')
  if (!modelId) return Response.json({ error: 'model_id required' }, { status: 400 })

  const { data, error } = await sb
    .from('promo_images')
    .select('*')
    .eq('model_id', modelId)
    .order('slot_index')

  if (error) return Response.json({ error: error.message }, { status: 500 })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const withUrls = (data ?? []).map((img: Record<string, unknown>) => ({
    ...img,
    url: `${url}/storage/v1/object/public/${BUCKET}/${img.storage_path}`,
  }))

  return Response.json(withUrls)
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()

  const formData  = await request.formData()
  const file      = formData.get('file') as File | null
  const modelId   = formData.get('model_id') as string | null
  const slotRaw   = formData.get('slot_index') as string | null

  if (!file || !modelId || slotRaw === null) {
    return Response.json({ error: 'file, model_id and slot_index required' }, { status: 400 })
  }

  const slotIndex = parseInt(slotRaw)
  if (isNaN(slotIndex) || slotIndex < 0 || slotIndex > 4) {
    return Response.json({ error: 'slot_index must be 0–4' }, { status: 400 })
  }

  // Remove old file for this slot if one exists
  const { data: existing } = await sb
    .from('promo_images')
    .select('storage_path')
    .eq('model_id', modelId)
    .eq('slot_index', slotIndex)
    .single()

  if (existing?.storage_path) {
    await sb.storage.from(BUCKET).remove([existing.storage_path as string])
  }

  const ext  = file.name.split('.').pop() ?? 'jpg'
  const path = `${modelId}/slot_${slotIndex}_${Date.now()}.${ext}`

  const bytes = await file.arrayBuffer()
  const { error: storageError } = await sb.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: file.type, upsert: true })

  if (storageError) return Response.json({ error: storageError.message }, { status: 500 })

  const { data: record, error: dbError } = await sb
    .from('promo_images')
    .upsert(
      { model_id: modelId, slot_index: slotIndex, storage_path: path, file_name: file.name, uploaded_at: new Date().toISOString() },
      { onConflict: 'model_id,slot_index' },
    )
    .select()
    .single()

  if (dbError) return Response.json({ error: dbError.message }, { status: 500 })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  return Response.json({
    ...record,
    url: `${url}/storage/v1/object/public/${BUCKET}/${path}`,
  })
}
