import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { format } from 'date-fns'

export async function GET() {
  const sb = getSupabase()
  const allRows = []
  const PAGE = 1000
  let from = 0

  while (true) {
    const { data, error } = await sb
      .from('tracking_links')
      .select('*')
      .order('imported_at', { ascending: false })
      .range(from, from + PAGE - 1)

    if (error) return Response.json({ error: error.message }, { status: 500 })
    if (!data || data.length === 0) break
    allRows.push(...data)
    if (data.length < PAGE) break
    from += PAGE
  }

  return Response.json({ rows: allRows })
}

export async function PATCH(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()

  // ── Bulk assign ───────────────────────────────────────────────────────────
  if (Array.isArray(body.ids)) {
    const { ids, assigned_to } = body as { ids: number[]; assigned_to: string }
    const now = format(new Date(), 'yyyy-MM-dd')

    const { data: rows, error: fetchErr } = await sb
      .from('tracking_links')
      .select('*')
      .in('id', ids)

    if (fetchErr || !rows) return Response.json({ error: 'Fetch failed' }, { status: 500 })

    const { error: updateErr } = await sb
      .from('tracking_links')
      .update({ assigned_to })
      .in('id', ids)

    if (updateErr) return Response.json({ error: updateErr.message }, { status: 500 })

    for (const row of rows) {
      if (assigned_to === 'paidgg') {
        await sb.from('paidgg').insert({ provider_name: row.partner_or_provider || row.tracking_link, model: row.model, tracking_link: row.tracking_link, amount_spent: row.amount_spent ?? 0, subs_promised: row.subs_agreed_receive ?? 0, subs_received: row.subs_received ?? 0, start_date: row.start_date || now, status: row.status || 'active' })
      } else if (assigned_to === 'swap') {
        await sb.from('swaps').insert({ partner_name: row.partner_or_provider || row.tracking_link, model: row.model, tracking_link: row.tracking_link, subs_agreed_receive: row.subs_agreed_receive ?? 0, subs_agreed_deliver: row.subs_agreed_deliver ?? 0, subs_received: row.subs_received ?? 0, subs_delivered: row.subs_delivered ?? 0, start_date: row.start_date || now, status: row.status || 'active' })
      } else if (assigned_to === 'ads') {
        await sb.from('ads').insert({ campaign_name: row.tracking_link, platform: 'Other', model: row.model, tracking_link: row.tracking_link, total_spent: row.amount_spent ?? 0, subs_received: row.subs_received ?? 0, start_date: row.start_date || now, status: row.status || 'active' })
      }
    }

    return Response.json({ ok: true, updated: ids.length })
  }

  // ── Update GG cost (amount_spent) ────────────────────────────────────────
  if (body.amount_spent !== undefined && !body.assigned_to && !body.ids) {
    const { id, amount_spent } = body as { id: number; amount_spent: number }
    const { error } = await sb.from('tracking_links').update({ amount_spent }).eq('id', id)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  // ── Update deal target (subs_agreed_receive) ─────────────────────────────
  if (body.subs_agreed_receive !== undefined && !body.assigned_to) {
    const { id, subs_agreed_receive } = body as { id: number; subs_agreed_receive: number }
    const { error } = await sb.from('tracking_links').update({ subs_agreed_receive }).eq('id', id)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  // ── Single assign ─────────────────────────────────────────────────────────
  const { id, assigned_to, model } = body as { id: number; assigned_to: string | null; model: string | null }

  // Fetch the tracking link row
  const { data: row, error: fetchErr } = await sb
    .from('tracking_links')
    .select('*')
    .eq('id', id)
    .single()

  if (fetchErr || !row) return Response.json({ error: 'Row not found' }, { status: 404 })

  // Update the tracking link
  const { error: updateErr } = await sb
    .from('tracking_links')
    .update({ assigned_to, model: model ?? row.model })
    .eq('id', id)

  if (updateErr) return Response.json({ error: updateErr.message }, { status: 500 })

  const now = format(new Date(), 'yyyy-MM-dd')
  const rowModel = model ?? row.model ?? null

  // Write to destination table
  if (assigned_to === 'paidgg') {
    await sb.from('paidgg').insert({
      provider_name: row.partner_or_provider || row.tracking_link,
      model: rowModel,
      tracking_link: row.tracking_link,
      amount_spent: row.amount_spent ?? 0,
      subs_promised: row.subs_agreed_receive ?? 0,
      subs_received: row.subs_received ?? 0,
      start_date: row.start_date || now,
      page_size: row.page_size ?? null,
      status: row.status || 'active',
    })
  } else if (assigned_to === 'swap') {
    await sb.from('swaps').insert({
      partner_name: row.partner_or_provider || row.tracking_link,
      model: rowModel,
      tracking_link: row.tracking_link,
      subs_agreed_receive: row.subs_agreed_receive ?? 0,
      subs_agreed_deliver: row.subs_agreed_deliver ?? 0,
      subs_received: row.subs_received ?? 0,
      subs_delivered: row.subs_delivered ?? 0,
      start_date: row.start_date || now,
      page_size: row.page_size ?? null,
      status: row.status || 'active',
    })
  } else if (assigned_to === 'ads') {
    await sb.from('ads').insert({
      campaign_name: row.tracking_link,
      platform: 'Other',
      model: rowModel,
      tracking_link: row.tracking_link,
      total_spent: row.amount_spent ?? 0,
      subs_received: row.subs_received ?? 0,
      start_date: row.start_date || now,
      status: row.status || 'active',
    })
  }

  return Response.json({ ok: true })
}

export async function DELETE(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = new URL(request.url)
  const idParam = searchParams.get('id')

  if (idParam) {
    const { error } = await sb.from('tracking_links').delete().eq('id', Number(idParam))
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  // Bulk delete
  const body = await request.json().catch(() => null)
  if (body?.ids && Array.isArray(body.ids)) {
    const { error } = await sb.from('tracking_links').delete().in('id', body.ids)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true, deleted: body.ids.length })
  }

  return Response.json({ error: 'No id or ids provided' }, { status: 400 })
}
