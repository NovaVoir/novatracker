import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const sb = getSupabase()
  const activeOnly = req.nextUrl.searchParams.get('active_only') === 'true'

  const [{ data, error }, { data: activeCreators }] = await Promise.all([
    sb.from('models').select('*').order('name', { ascending: true }),
    activeOnly
      ? sb.from('creators').select('name').neq('status', 'archived')
      : Promise.resolve({ data: [] }),
  ])

  if (error) return Response.json({ error: error.message }, { status: 500 })

  let models = data ?? []
  if (activeOnly && activeCreators) {
    // Only show models that have a matching active creator — this removes both
    // explicitly archived creators AND orphaned legacy rows with no creator at all.
    const activeNames = new Set(activeCreators.map((c: { name: string }) => c.name))
    models = models.filter(m => activeNames.has(m.name))
  }

  return Response.json({ models })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()

  const { name, photo_url, platform, pay_structure, salary_amount, split_percentage, start_date, notes } = body

  if (!name) return Response.json({ error: 'name is required' }, { status: 400 })
  if (!platform) return Response.json({ error: 'platform is required' }, { status: 400 })

  const { data, error } = await sb
    .from('models')
    .insert({
      name,
      photo_url: photo_url || null,
      platform: platform || 'onlyfans',
      pay_structure: pay_structure || 'split',
      salary_amount: salary_amount || null,
      split_percentage: split_percentage || null,
      start_date: start_date || null,
      notes: notes || null,
      onboarding_day: 1,
      onboarding_complete: false,
      exempt_this_week: false,
    })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ model: data }, { status: 201 })
}

export async function PUT(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { id, ...rest } = body

  // Fetch old name before update so we can cascade renames
  const { data: before } = await sb.from('models').select('name').eq('id', id).single()
  const oldName = before?.name as string | undefined

  const { data, error } = await sb.from('models').update(rest).eq('id', id).select().single()
  if (error) return Response.json({ error: error.message }, { status: 500 })

  const newName = data?.name as string | undefined

  // Cascade name change across all dependent tables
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

  // Sync photo_url across all models rows and creators (use newName which is correct after rename)
  const nameForPhotoSync = newName ?? oldName
  if (rest.photo_url && nameForPhotoSync) {
    await Promise.all([
      sb.from('models').update({ photo_url: rest.photo_url }).eq('name', nameForPhotoSync).neq('id', id),
      sb.from('creators').update({ photo_url: rest.photo_url }).eq('name', nameForPhotoSync),
    ])
  }

  return Response.json({ model: data })
}
