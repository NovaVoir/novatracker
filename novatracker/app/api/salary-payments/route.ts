import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export const runtime = 'nodejs'

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('salary_payments')
    .select('model_name, payment_date, amount, paid_at, paid_by')
    .order('payment_date', { ascending: false })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ payments: data ?? [] })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { model_name, payment_date, amount, action } = body

  if (!model_name || !payment_date) {
    return Response.json({ error: 'model_name and payment_date required' }, { status: 400 })
  }

  const sb = getSupabase()

  if (action === 'unmark') {
    const { error } = await sb
      .from('salary_payments')
      .update({ paid_at: null, paid_by: null })
      .eq('model_name', model_name)
      .eq('payment_date', payment_date)

    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  // mark_paid — upsert the row
  const { error } = await sb
    .from('salary_payments')
    .upsert({
      model_name,
      payment_date,
      amount: amount ?? 0,
      paid_at: new Date().toISOString(),
    }, { onConflict: 'model_name,payment_date' })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
