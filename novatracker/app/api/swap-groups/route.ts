import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()

  const { data: groups, error: groupsError } = await sb
    .from('swap_groups')
    .select('*')
    .order('team_number', { ascending: true })

  if (groupsError) return Response.json({ error: groupsError.message }, { status: 500 })

  const { data: members, error: membersError } = await sb
    .from('swap_group_members')
    .select('*')
    .order('created_at', { ascending: true })

  if (membersError) return Response.json({ error: membersError.message }, { status: 500 })

  const groupsWithMembers = (groups ?? []).map(group => ({
    ...group,
    members: (members ?? []).filter(m => m.group_id === group.id),
  }))

  return Response.json({ groups: groupsWithMembers })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { team_number, platform = 'onlyfans' } = body

  if (!team_number) return Response.json({ error: 'team_number is required' }, { status: 400 })

  const { data, error } = await sb
    .from('swap_groups')
    .insert({ team_number, platform })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ group: data }, { status: 201 })
}

export async function PUT(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { group_id, model_name, platform = 'onlyfans' } = body

  if (!group_id || !model_name) return Response.json({ error: 'group_id and model_name are required' }, { status: 400 })

  const { data, error } = await sb
    .from('swap_group_members')
    .insert({ group_id, model_name, platform })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ member: data }, { status: 201 })
}

export async function DELETE(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = new URL(request.url)

  const id          = searchParams.get('id')
  const group_id    = searchParams.get('group_id')
  const model_name  = searchParams.get('model_name')

  if (id) {
    // Delete entire group
    const { error } = await sb.from('swap_groups').delete().eq('id', id)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  if (group_id && model_name) {
    // Remove a single member
    const { error } = await sb
      .from('swap_group_members')
      .delete()
      .eq('group_id', group_id)
      .eq('model_name', model_name)

    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  return Response.json({ error: 'Provide either id (group) or group_id + model_name' }, { status: 400 })
}
