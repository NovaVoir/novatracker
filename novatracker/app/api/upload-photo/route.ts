import { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  // Prefer service role key (bypasses RLS), fall back to anon key
  const uploadKey   = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !uploadKey) {
    return Response.json({ error: 'Missing Supabase env vars' }, { status: 500 })
  }

  const formData  = await request.formData()
  const file      = formData.get('file') as File | null
  const modelName = (formData.get('modelName') as string | null) ?? 'model'

  if (!file) return Response.json({ error: 'No file provided' }, { status: 400 })

  const ext      = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
  const safeName = modelName.replace(/[^a-z0-9]/gi, '-').toLowerCase()
  const path     = `${safeName}-${Date.now()}.${ext}`

  const arrayBuffer = await file.arrayBuffer()

  const uploadRes = await fetch(
    `${supabaseUrl}/storage/v1/object/model-photos/${path}`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${uploadKey}`,
        'apikey': uploadKey,
        'Content-Type': file.type,
        'x-upsert': 'true',
      },
      body: arrayBuffer,
    }
  )

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => uploadRes.statusText)
    return Response.json({ error: `Storage error (${uploadRes.status}): ${errText}` }, { status: 500 })
  }

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/model-photos/${path}`
  return Response.json({ url: publicUrl })
}
