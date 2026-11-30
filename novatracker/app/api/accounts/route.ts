import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const sb = getSupabase()
  const creatorId = req.nextUrl.searchParams.get('creator_id')
  const platform  = req.nextUrl.searchParams.get('platform')
  const fanslyOnly = req.nextUrl.searchParams.get('fansly_only') === 'true'
  const includeTokens = req.nextUrl.searchParams.get('includeTokens') === 'true'

  let query = sb
    .from('accounts')
    .select(includeTokens
      ? '*, creators(id, name, color, photo_url)'
      : 'id, creator_id, platform, persona_name, split_percentage, username, email, password, active, created_at, creators(id, name, color, photo_url)'
    )
    .order('platform', { ascending: true })

  if (creatorId) query = query.eq('creator_id', creatorId)
  if (platform)  query = query.eq('platform', platform)
  if (fanslyOnly) query = query.like('platform', 'fansly_%')

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (data || []).map((r: any) => ({
    ...r,
    has_token: !!r.fansly_token,
    has_password: !!r.password,
    fansly_token: includeTokens ? r.fansly_token : undefined,
    password: undefined,
  }))

  return Response.json({ accounts: rows })
}

export async function POST(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json()
  const { creator_id, platform, persona_name, split_percentage, username, email, password, fansly_token, infloww_name, active = true } = body
  if (!creator_id) return Response.json({ error: 'creator_id is required' }, { status: 400 })
  if (!platform)   return Response.json({ error: 'platform is required' }, { status: 400 })

  const { data, error } = await sb
    .from('accounts')
    .upsert({ creator_id, platform, persona_name: persona_name || null, split_percentage: split_percentage ?? null, username: username || null, email: email || null, password: password || null, fansly_token: fansly_token || null, infloww_name: infloww_name || null, active }, { onConflict: 'creator_id,platform' })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ account: data }, { status: 201 })
}

export async function PUT(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json()
  const { id, ...rest } = body
  if (!id) return Response.json({ error: 'id is required' }, { status: 400 })

  const passwordReceived = typeof rest.password === 'string' && rest.password.length > 0

  // Never wipe password/token if not provided
  if (rest.password === '' || rest.password === undefined) delete rest.password
  if (rest.fansly_token === '' || rest.fansly_token === undefined) delete rest.fansly_token

  const { data, error } = await sb.from('accounts').update(rest).eq('id', id).select().single()
  if (error) return Response.json({ error: error.message, debug: { passwordReceived, fields: Object.keys(rest) } }, { status: 500 })
  return Response.json({ account: data, debug: { passwordReceived, savedPasswordLength: (data as any)?.password?.length ?? 0 } })
}

export async function DELETE(req: NextRequest) {
  const sb = getSupabase()
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return Response.json({ error: 'id is required' }, { status: 400 })

  const { error } = await sb.from('accounts').delete().eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
