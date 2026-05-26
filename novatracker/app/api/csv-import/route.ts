import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { rows, type } = body

  if (type === 'revenue') {
    const results = { imported: 0, errors: [] as string[], models: [] as string[] }
    const { error } = await sb.from('revenue_daily').upsert(rows, {
      onConflict: 'date,model_name,platform',
      ignoreDuplicates: false,
    })
    if (error) {
      results.errors.push(error.message)
    } else {
      results.imported = rows.length
      results.models = Array.from(new Set(rows.map((r: Record<string, string>) => r.model_name).filter(Boolean)))
    }
    return Response.json(results)
  }

  if (type === 'tracking') {
    const results = { imported: 0, errors: [] as string[] }
    const inserts = rows.map((row: Record<string, unknown>) => ({
      tracking_link: row.tracking_link,
      model: row._detected_model ?? row.model ?? null,
      subs_received: row.subs_received ?? 0,
      subs_delivered: row.subs_delivered ?? 0,
      subs_agreed_receive: row.subs_agreed_receive ?? 0,
      subs_agreed_deliver: row.subs_agreed_deliver ?? 0,
      amount_spent: row.amount_spent ?? 0,
      start_date: row.start_date || null,
      partner_or_provider: row.partner_or_provider ?? null,
      status: row.status ?? 'active',
      clicks: row.clicks ?? 0,
      subscription_cvr: row.subscription_cvr ?? null,
      earnings: row.earnings ?? 0,
      spending_cvr: row.spending_cvr ?? null,
      fans_who_spent: row.fans_who_spent ?? 0,
      profit: row.profit ?? 0,
      cpc: row.cpc ?? 0,
      epc: row.epc ?? 0,
      cps: row.cps ?? 0,
      aeps: row.aeps ?? 0,
      roi: row.roi ?? null,
      source: row.source ?? null,
      assigned_to: null,
    }))
    // Deduplicate by (tracking_link, model) — last occurrence wins
    const deduped = new Map<string, typeof inserts[0]>()
    for (const row of inserts) {
      const key = `${row.tracking_link}||${row.model ?? ''}`
      deduped.set(key, row)
    }
    const uniqueInserts = Array.from(deduped.values())

    // Fetch existing (tracking_link, model, assigned_to) — assigned_to needed to protect manual fields
    const existingAll: Array<{ tracking_link: string; model: string | null; assigned_to: string | null }> = []
    for (let p = 0; ; p += 1000) {
      const { data: page } = await sb.from('tracking_links').select('tracking_link,model,assigned_to').range(p, p + 999)
      if (!page || page.length === 0) break
      existingAll.push(...page)
      if (page.length < 1000) break
    }
    const existingMap = new Map(existingAll.map(r => [`${r.tracking_link}||${r.model ?? ''}`, r]))

    const newRows = uniqueInserts.filter(r => !existingMap.has(`${r.tracking_link}||${r.model ?? ''}`))
    const updateRows = uniqueInserts.filter(r => existingMap.has(`${r.tracking_link}||${r.model ?? ''}`))

    const BATCH = 500

    // Insert brand new links
    for (let i = 0; i < newRows.length; i += BATCH) {
      const { error } = await sb.from('tracking_links').insert(newRows.slice(i, i + BATCH))
      if (error) results.errors.push(`Insert: ${error.message}`)
      else results.imported += newRows.slice(i, i + BATCH).length
    }

    // Update stats only on existing links (preserves assigned_to and manually-entered costs)
    for (const row of updateRows) {
      const existing = existingMap.get(`${row.tracking_link}||${row.model ?? ''}`)
      const isPaidGG = existing?.assigned_to === 'paidgg'

      const updatePayload: Record<string, unknown> = {
        subs_received: row.subs_received,
        subs_delivered: row.subs_delivered,
        start_date: row.start_date,
        clicks: row.clicks,
        subscription_cvr: row.subscription_cvr,
        earnings: row.earnings,
        spending_cvr: row.spending_cvr,
        fans_who_spent: row.fans_who_spent,
        profit: row.profit,
        cpc: row.cpc,
        epc: row.epc,
        cps: row.cps,
        aeps: row.aeps,
        roi: row.roi,
        source: row.source,
      }

      // Preserve manually-entered GG cost — never let a CSV re-import zero it out
      if (!isPaidGG) {
        updatePayload.amount_spent = row.amount_spent
      }

      const { error } = await sb
        .from('tracking_links')
        .update(updatePayload)
        .eq('tracking_link', row.tracking_link as string)
        .eq('model', row.model as string)
      if (error) results.errors.push(`Update ${row.tracking_link}: ${error.message}`)
      else results.imported++
    }

    // Write snapshots for every link in this import (new + updated)
    const snappedAt = new Date().toISOString()
    const snapRows = uniqueInserts.map(row => ({
      tracking_link: row.tracking_link,
      model: row.model ?? null,
      subs_received: Number(row.subs_received) || 0,
      snapped_at: snappedAt,
    }))
    let snapshotErrors = 0
    for (let i = 0; i < snapRows.length; i += BATCH) {
      const { error } = await sb.from('tracking_snapshots').insert(snapRows.slice(i, i + BATCH))
      if (error) snapshotErrors++
    }
    if (snapshotErrors > 0) {
      results.errors.push(`Snapshot write failed (${snapshotErrors} batch${snapshotErrors > 1 ? 'es' : ''}) — ensure the tracking_snapshots table exists in Supabase`)
    }

    return Response.json(results)
  }

  return Response.json({ error: 'Unknown type' }, { status: 400 })
}
