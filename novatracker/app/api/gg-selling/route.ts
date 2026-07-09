import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const model = request.nextUrl.searchParams.get('model')

  let query = sb
    .from('gg_selling')
    .select('*')
    .order('created_at', { ascending: false })

  if (model && model !== 'all') query = query.eq('model', model)

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ deals: data || [] })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { model, client_name, package_price, deal_amount, subs_delivered, sale_date, start_date, end_date, notes } = body

  if (!model) return Response.json({ error: 'model is required' }, { status: 400 })
  if (!deal_amount) return Response.json({ error: 'deal_amount is required' }, { status: 400 })

  const { data, error } = await sb
    .from('gg_selling')
    .insert({
      model,
      client_name: client_name || '',
      package_price: package_price || 0,
      deal_amount: deal_amount || 100,
      subs_delivered: subs_delivered || 0,
      sale_date: sale_date || null,
      start_date: start_date || null,
      end_date: end_date || null,
      notes: notes || '',
      status: 'active',
    })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ deal: data }, { status: 201 })
}

export async function PATCH(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { id, ...updates } = body

  if (!id) return Response.json({ error: 'id is required' }, { status: 400 })

  const { data, error } = await sb
    .from('gg_selling')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ deal: data })
}

export async function DELETE(request: NextRequest) {
  const sb = getSupabase()
  const id = request.nextUrl.searchParams.get('id')

  if (!id) return Response.json({ error: 'id is required' }, { status: 400 })

  const { error } = await sb.from('gg_selling').delete().eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
