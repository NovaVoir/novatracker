import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('models')
    .select('*')
    .order('name', { ascending: true })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ models: data })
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
  const { data, error } = await sb.from('models').update(rest).eq('id', id).select().single()
  if (error) return Response.json({ error: error.message }, { status: 500 })

  // If photo_url was updated, sync it to all other entries with the same name
  if (rest.photo_url && data?.name) {
    await sb.from('models')
      .update({ photo_url: rest.photo_url })
      .eq('name', data.name)
      .neq('id', id)
      .is('photo_url', null)
  }

  return Response.json({ model: data })
}
