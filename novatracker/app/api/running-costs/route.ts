import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

// PUT /api/running-costs — OVERRIDE mode: delete all existing, then bulk insert from CSV
export async function PUT(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { records } = body

  if (!Array.isArray(records) || records.length === 0) {
    return Response.json({ error: 'records array required' }, { status: 400 })
  }

  // Wipe all existing running costs before inserting CSV data
  const { error: deleteError } = await sb
    .from('running_costs')
    .delete()
    .not('id', 'is', null)

  if (deleteError) return Response.json({ error: deleteError.message }, { status: 500 })

  const rows = records.map((r: Record<string, unknown>) => ({
    name:        r.name,
    amount:      Number(r.amount ?? 0),
    cost_type:   r.cost_type ?? 'general',
    model_name:  r.cost_type === 'model' ? (r.model_name ?? null) : null,
    frequency:   r.frequency ?? 'monthly',
    notes:       r.notes ?? '',
    cost_date:   r.cost_date ?? new Date().toISOString().slice(0, 10),
    active:      r.active !== false,
    updated_at:  new Date().toISOString(),
  }))

  const { error, count } = await sb
    .from('running_costs')
    .insert(rows, { count: 'exact' })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true, count })
}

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
  const { name, amount, cost_type, model_name, account_platform, frequency, notes, cost_date, tag } = body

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
      account_platform: cost_type === 'model' ? (account_platform ?? 'both') : null,
      frequency: frequency ?? 'monthly',
      notes: notes ?? '',
      cost_date: cost_date ?? new Date().toISOString().slice(0, 10),
      active: true,
      tag: tag ?? 'fixed',
      updated_at: new Date().toISOString(),
    })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}
