import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

async function cascadeRename(sb: ReturnType<typeof getSupabase>, oldName: string, newName: string) {
  await Promise.all([
    sb.from('revenue_daily').update({ model_name: newName }).eq('model_name', oldName),
    sb.from('running_costs').update({ model_name: newName }).eq('model_name', oldName),
    sb.from('salary_payments').update({ model_name: newName }).eq('model_name', oldName),
    sb.from('gg_selling').update({ model: newName }).eq('model', oldName),
    sb.from('models').update({ name: newName }).eq('name', oldName),
    sb.from('fansly_launch_tracker').update({ model_name: newName }).eq('model_name', oldName),
  ])
}

export async function GET(req: NextRequest) {
  const sb = getSupabase()
  const includeArchived = req.nextUrl.searchParams.get('include_archived') === 'true'

  let query = sb.from('creators').select('*, accounts(*)').order('name', { ascending: true })
  if (!includeArchived) query = query.neq('status', 'archived')

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })

  // Strip plaintext passwords before sending to client; expose has_password flag instead
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const creators = (data || []).map((c: any) => ({
    ...c,
    accounts: (c.accounts || []).map((a: any) => ({
      ...a,
      has_password: !!a.password,
      has_token: !!a.fansly_token,
      password: undefined,
      fansly_token: undefined,
    })),
  }))

  return Response.json({ creators })
}

export async function POST(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json()
  const { name, status = 'active', type = 'salary', salary_amount, salary_frequency, salary_day, infloww_name, photo_url, color = '#888888', notes, start_date } = body
  if (!name) return Response.json({ error: 'name is required' }, { status: 400 })

  const { data, error } = await sb
    .from('creators')
    .insert({ name, status, type, salary_amount: salary_amount || null, salary_frequency: salary_frequency || null, salary_day: salary_day || null, infloww_name: infloww_name || null, photo_url: photo_url || null, color, notes: notes || null, start_date: start_date || null, onboarding_triggered: false })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ creator: data }, { status: 201 })
}

export async function PUT(req: NextRequest) {
  const sb = getSupabase()
  const { id, ...rest } = await req.json()
  if (!id) return Response.json({ error: 'id is required' }, { status: 400 })

  // Fetch current record before updating so we can detect name changes
  const { data: current } = await sb.from('creators').select('name').eq('id', id).single()
  const oldName = current?.name as string | undefined

  const { data, error } = await sb.from('creators').update(rest).eq('id', id).select().single()
  if (error) return Response.json({ error: error.message }, { status: 500 })

  // Cascade name change to every table that stores model name as a plain string
  if (rest.name && oldName && rest.name !== oldName) {
    await cascadeRename(sb, oldName, rest.name)
  }

  // When archiving a creator, deactivate all their accounts (stops the Fansly scraper)
  if (rest.status === 'archived') {
    await sb.from('accounts').update({ active: false }).eq('creator_id', id)
  }

  // Sync photo_url to the legacy models table so all other pages stay in sync
  if (rest.photo_url && data?.name) {
    await sb.from('models').update({ photo_url: rest.photo_url }).eq('name', data.name)
  }

  return Response.json({ creator: data })
}

export async function DELETE(req: NextRequest) {
  const sb = getSupabase()
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return Response.json({ error: 'id is required' }, { status: 400 })

  const { error } = await sb.from('creators').delete().eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
