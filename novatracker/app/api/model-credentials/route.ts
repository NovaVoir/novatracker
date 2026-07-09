// Model credentials now reads from the `accounts` table (joined with `creators`).
// The accounts table is the single source of truth, managed via the Models tab.
// This route is kept for backward compat — the Model Credentials page still uses it.
import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const sb = getSupabase()
  const includeTokens = req.nextUrl.searchParams.get('includeTokens') === 'true'

  const cols = includeTokens
    ? 'id, creator_id, platform, persona_name, email, active, fansly_token, created_at, creators(name, photo_url, color)'
    : 'id, creator_id, platform, persona_name, email, active, fansly_token, created_at, creators(name, photo_url, color)'

  const { data, error } = await sb
    .from('accounts')
    .select(cols)
    .like('platform', 'fansly_%')
    .eq('active', true)
    .order('platform')

  if (error) return Response.json({ error: error.message }, { status: 500 })

  const credentials = (data ?? []).map((r: Record<string, unknown>) => {
    const creator = r.creators as { name: string; photo_url: string | null; color: string } | null
    return {
      id: r.id,
      model_name: creator?.name ?? '',
      linked_model_name: r.persona_name ?? creator?.name ?? '',
      platform: r.platform,
      email: r.email,
      active: r.active,
      created_at: r.created_at,
      photo_url: creator?.photo_url ?? null,
      color: creator?.color ?? '#888',
      has_token: !!(r.fansly_token as string | null),
      fansly_token: includeTokens ? (r.fansly_token ?? null) : undefined,
    }
  })

  return Response.json({ credentials })
}

export async function POST(req: NextRequest) {
  // Writes credentials to the accounts table via the accounts API.
  // Expects: { model_name, platform, email, password, fansly_token }
  const sb = getSupabase()
  const body = await req.json()
  const { model_name, platform, email, password, fansly_token } = body

  if (!model_name || !platform) {
    return Response.json({ error: 'model_name and platform are required' }, { status: 400 })
  }

  // Look up creator id by name
  const { data: creator } = await sb.from('creators').select('id').ilike('name', model_name).single()
  if (!creator) return Response.json({ error: `Creator "${model_name}" not found. Add them in the Models tab first.` }, { status: 404 })

  const { error } = await sb.from('accounts').upsert(
    { creator_id: creator.id, platform, email: email ?? null, password: password ?? null, active: true, ...(fansly_token ? { fansly_token } : {}) },
    { onConflict: 'creator_id,platform' }
  )
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const sb = getSupabase()
  const { id } = await req.json()
  if (!id) return Response.json({ error: 'id required' }, { status: 400 })
  // Deactivate rather than delete
  const { error } = await sb.from('accounts').update({ active: false }).eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
