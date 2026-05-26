import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

// GET /api/running-costs — returns all running costs
export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('running_costs')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

// POST /api/running-costs — create a new cost entry
export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { name, amount, cost_type, model_name, frequency, notes, cost_date } = body

  if (!name || amount === undefined) {
    return Response.json({ error: 'name and amount required' }, { status: 400 })
  }

  const { data, error } = await sb
    .from('running_costs')
    .insert({
      name,
      amount: Number(amount),
      cost_type: cost_type ?? 'general',
      model_name: cost_type === 'model' ? (model_name ?? null) : null,
      frequency: frequency ?? 'monthly',
      notes: notes ?? '',
      cost_date: cost_date ?? new Date().toISOString().slice(0, 10),
      active: true,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}
