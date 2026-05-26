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
  const { name, amount, cost_type, model_name, frequency, notes, active, cost_date } = body

  const { data, error } = await sb
    .from('running_costs')
    .update({
      ...(name !== undefined && { name }),
      ...(amount !== undefined && { amount: Number(amount) }),
      ...(cost_type !== undefined && { cost_type }),
      ...(cost_type === 'model' ? { model_name: model_name ?? null } : cost_type === 'general' ? { model_name: null } : {}),
      ...(frequency !== undefined && { frequency }),
      ...(notes !== undefined && { notes }),
      ...(active !== undefined && { active }),
      ...(cost_date !== undefined && { cost_date }),
      updated_at: new Date().toISOString(),
    })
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
