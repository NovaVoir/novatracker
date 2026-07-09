import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

// GET — list all accounts (passwords excluded)
export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('staff_accounts')
    .select('id, staff_name, username, team, crypto_address, active, created_at')
    .order('staff_name')

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

// POST — create new account
export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const { staff_name, username, password, team, crypto_address } = await request.json()

  if (!staff_name || !username || !password) {
    return Response.json({ error: 'staff_name, username and password are required' }, { status: 400 })
  }

  const { data, error } = await sb
    .from('staff_accounts')
    .insert({
      staff_name:     staff_name.trim(),
      username:       username.toLowerCase().trim(),
      password,
      team:           team ?? 'Chatting',
      crypto_address: crypto_address?.trim() || null,
      active:         true,
    })
    .select('id')
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true, id: data.id })
}

// PATCH — update account (pass any subset of fields; password only updated if provided)
export async function PATCH(request: NextRequest) {
  const sb = getSupabase()
  const { id, ...patch } = await request.json()

  if (!id) return Response.json({ error: 'id required' }, { status: 400 })

  // Normalise username if being changed
  if (patch.username) patch.username = patch.username.toLowerCase().trim()
  // Remove empty password — don't overwrite with blank
  if (patch.password === '' || patch.password === null || patch.password === undefined) {
    delete patch.password
  }

  const { error } = await sb
    .from('staff_accounts')
    .update(patch)
    .eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

// DELETE — remove account
export async function DELETE(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')

  if (!id) return Response.json({ error: 'id required' }, { status: 400 })

  const { error } = await sb
    .from('staff_accounts')
    .delete()
    .eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
