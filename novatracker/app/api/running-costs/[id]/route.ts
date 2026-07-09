import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

// PUT /api/running-costs/[id] — update a cost entry
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const sb = getSupabase()
  const body = await request.json()
  const { name, amount, cost_type, model_name, frequency, notes, active, cost_date, tag, account_platform } = body

  // Build patch from only the fields that were actually sent
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (name             !== undefined) patch.name             = name
  if (amount           !== undefined) patch.amount           = Number(amount)
  if (cost_type        !== undefined) patch.cost_type        = cost_type
  if (model_name       !== undefined) patch.model_name       = model_name   // saved independently — no cost_type dependency
  if (frequency        !== undefined) patch.frequency        = frequency
  if (notes            !== undefined) patch.notes            = notes
  if (active           !== undefined) patch.active           = active
  if (cost_date        !== undefined) patch.cost_date        = cost_date
  if (tag              !== undefined) patch.tag              = tag
  if (account_platform !== undefined) patch.account_platform = account_platform

  const { data, error } = await sb
    .from('running_costs')
    .update(patch)
    .eq('id', id)
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}

// DELETE /api/running-costs/[id] — delete a cost entry
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const sb = getSupabase()

  const { error } = await sb
    .from('running_costs')
    .delete()
    .eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
