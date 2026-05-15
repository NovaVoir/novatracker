import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const model = searchParams.get('model')

  let query = supabase.from('miscellaneous').select('*').order('imported_date', { ascending: false })
  if (model && model !== 'All Models') query = query.eq('model', model)

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ data: data || [] })
}

export async function PUT(request: NextRequest) {
  const body = await request.json()
  const { id, assign_to, ...payload } = body

  if (assign_to === 'GG Swap') {
    const { data: row } = await supabase.from('miscellaneous').select('*').eq('id', id).single()
    if (row) {
      await supabase.from('swaps').insert({
        partner_name: row.partner_or_provider || row.tracking_link,
        model: row.model,
        tracking_link: row.tracking_link,
        subs_agreed_receive: row.subs_agreed_receive || 0,
        subs_agreed_deliver: row.subs_agreed_deliver || 0,
        subs_received: row.subs_received || 0,
        subs_delivered: row.subs_delivered || 0,
        start_date: row.start_date,
        page_size: row.page_size,
        status: row.status || 'active',
      })
      await supabase.from('miscellaneous').delete().eq('id', id)
    }
  } else if (assign_to === 'Paid GG') {
    const { data: row } = await supabase.from('miscellaneous').select('*').eq('id', id).single()
    if (row) {
      await supabase.from('paidgg').insert({
        provider_name: row.partner_or_provider || row.tracking_link,
        model: row.model,
        tracking_link: row.tracking_link,
        amount_spent: row.amount_spent || 0,
        subs_promised: row.subs_agreed_receive || 0,
        subs_received: row.subs_received || 0,
        start_date: row.start_date,
        page_size: row.page_size,
        status: row.status || 'active',
      })
      await supabase.from('miscellaneous').delete().eq('id', id)
    }
  } else if (assign_to === 'Paid Ads') {
    const { data: row } = await supabase.from('miscellaneous').select('*').eq('id', id).single()
    if (row) {
      await supabase.from('ads').insert({
        campaign_name: row.tracking_link,
        platform: 'Other',
        model: row.model,
        tracking_link: row.tracking_link,
        total_spent: row.amount_spent || 0,
        subs_received: row.subs_received || 0,
        start_date: row.start_date,
        status: row.status || 'active',
      })
      await supabase.from('miscellaneous').delete().eq('id', id)
    }
  } else {
    const { error } = await supabase.from('miscellaneous').update(payload).eq('id', id)
    if (error) return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ success: true })
}
