import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const sb = getSupabase()
  const { id } = await params

  const formData = await request.formData()
  const file = formData.get('photo') as File | null
  if (!file) return Response.json({ error: 'No file provided' }, { status: 400 })

  const originalExt = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const isHeic = originalExt === 'heic' || originalExt === 'heif' || file.type === 'image/heic' || file.type === 'image/heif'

  let uploadBuffer: Uint8Array
  let contentType: string
  let ext: string

  const arrayBuffer = await file.arrayBuffer()

  if (isHeic) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const heicConvert = require('heic-convert')
    const jpegBuffer = await heicConvert({
      buffer: Buffer.from(arrayBuffer),
      format: 'JPEG',
      quality: 0.9,
    })
    uploadBuffer = new Uint8Array(jpegBuffer)
    contentType = 'image/jpeg'
    ext = 'jpg'
  } else {
    uploadBuffer = new Uint8Array(arrayBuffer)
    contentType = file.type || 'image/jpeg'
    ext = originalExt
  }

  const path = `model-${id}-${Date.now()}.${ext}`

  const { error: uploadError } = await sb.storage
    .from('model-photos')
    .upload(path, uploadBuffer, { contentType, upsert: true })

  if (uploadError) return Response.json({ error: uploadError.message }, { status: 500 })

  const { data: { publicUrl } } = sb.storage.from('model-photos').getPublicUrl(path)

  const { error: updateError } = await sb
    .from('models')
    .update({ photo_url: publicUrl })
    .eq('id', id)

  if (updateError) return Response.json({ error: updateError.message }, { status: 500 })

  return Response.json({ photo_url: publicUrl })
}
