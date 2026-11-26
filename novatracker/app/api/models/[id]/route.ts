import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const sb = getSupabase()
  const { id } = await params

  const { data, error } = await sb
    .from('models')
    .select('*')
    .eq('id', id)
    .single()

  if (error) return Response.json({ error: error.message }, { status: 404 })
  return Response.json({ model: data })
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const sb = getSupabase()
  const { id } = await params
  const body = await request.json()

  const { data: before } = await sb.from('models').select('name').eq('id', id).single()
  const oldName = before?.name as string | undefined

  const { data, error } = await sb
    .from('models')
    .update(body)
    .eq('id', id)
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })

  const newName = data?.name as string | undefined

  if (oldName && newName && oldName !== newName) {
    await Promise.all([
      sb.from('creators').update({ name: newName }).eq('name', oldName),
      sb.from('models').update({ name: newName }).eq('name', oldName).neq('id', id),
      sb.from('promotions_rota').update({ creator_name: newName }).eq('creator_name', oldName),
      sb.from('promotions_images').update({ creator_name: newName }).eq('creator_name', oldName),
      sb.from('promotions_pairings').update({ promoter: newName }).eq('promoter', oldName),
      sb.from('promotions_pairings').update({ promoted: newName }).eq('promoted', oldName),
    ])
  }

  const nameForPhotoSync = newName ?? oldName
  if (body.photo_url && nameForPhotoSync) {
    await Promise.all([
      sb.from('models').update({ photo_url: body.photo_url }).eq('name', nameForPhotoSync).neq('id', id),
      sb.from('creators').update({ photo_url: body.photo_url }).eq('name', nameForPhotoSync),
    ])
  }

  return Response.json({ model: data })
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const sb = getSupabase()
  const { id } = await params

  const { error } = await sb
    .from('models')
    .delete()
    .eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ success: true })
}
