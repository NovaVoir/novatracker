import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { rows, type } = body

  if (type === 'revenue') {
    const results = { imported: 0, errors: [] as string[], models: [] as string[], newModels: [] as string[] }
    const { error } = await sb.from('revenue_daily').upsert(rows, {
      onConflict: 'date,model_name,platform',
      ignoreDuplicates: false,
    })
    if (error) {
      results.errors.push(error.message)
    } else {
      results.imported = rows.length
      results.models = Array.from(new Set(rows.map((r: Record<string, string>) => r.model_name).filter(Boolean)))

      // Auto-add any model names not yet in the models table
      const uniqueModelNames: string[] = results.models
      if (uniqueModelNames.length > 0) {
        const { data: existingModels } = await sb.from('models').select('name')
        const existingNames = new Set((existingModels ?? []).map((m: { name: string }) => m.name.toLowerCase()))
        const newModelNames = uniqueModelNames.filter(n => !existingNames.has(n.toLowerCase()))
        if (newModelNames.length > 0) {
          const inserts = newModelNames.map(name => ({
            name,
            platform: 'onlyfans',
            pay_structure: 'split',
            onboarding_day: 1,
            onboarding_complete: false,
            exempt_this_week: false,
          }))
          const { error: insertErr } = await sb.from('models').insert(inserts)
          if (!insertErr) results.newModels = newModelNames
        }
      }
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
    // Deduplicate by (tracking_link, model) pair — matches the DB constraint
    const deduped = new Map<string, typeof inserts[0]>()
    for (const row of inserts) {
      const key = `${row.tracking_link}|||${row.model ?? ''}`
      if (!deduped.has(key)) deduped.set(key, row)
    }
    const uniqueInserts = Array.from(deduped.values())

    const BATCH    = 500
    const PARALLEL = 20

    // Paginate through all existing rows — PostgREST server max_rows caps .limit() silently
    const PAGE_SIZE = 1000
    const allExisting: { tracking_link: string; model: string | null; assigned_to: string | null; amount_spent: number | null }[] = []
    for (let page = 0; ; page++) {
      const { data, error: fetchErr } = await sb
        .from('tracking_links')
        .select('tracking_link, model, assigned_to, amount_spent')
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
      if (fetchErr) { results.errors.push(`Fetch: ${fetchErr.message}`); return Response.json(results) }
      if (!data || data.length === 0) break
      allExisting.push(...data)
      if (data.length < PAGE_SIZE) break
    }

    // Key by (tracking_link, model) to match constraint — same as dedup key
    const existingMap = new Map(allExisting.map(r => [`${r.tracking_link}|||${r.model ?? ''}`, r]))

    const newRows    = uniqueInserts.filter(r => !existingMap.has(`${r.tracking_link}|||${r.model ?? ''}`))
    const updateRows = uniqueInserts.filter(r =>  existingMap.has(`${r.tracking_link}|||${r.model ?? ''}`))

    // Insert genuinely new rows in batches
    for (let i = 0; i < newRows.length; i += BATCH) {
      const { error } = await sb.from('tracking_links').insert(newRows.slice(i, i + BATCH))
      if (error) results.errors.push(`Insert: ${error.message}`)
      else results.imported += newRows.slice(i, i + BATCH).length
    }

    // Update stats on existing rows — match by (tracking_link, model) to avoid touching other rows
    for (let i = 0; i < updateRows.length; i += PARALLEL) {
      await Promise.all(updateRows.slice(i, i + PARALLEL).map(async row => {
        const key      = `${row.tracking_link}|||${row.model ?? ''}`
        const existing = existingMap.get(key)
        const isPaidGG = existing?.assigned_to === 'paidgg'
        const statsOnly = {
          subs_received:    row.subs_received,
          subs_delivered:   row.subs_delivered,
          start_date:       row.start_date,
          clicks:           row.clicks,
          subscription_cvr: row.subscription_cvr,
          earnings:         row.earnings,
          spending_cvr:     row.spending_cvr,
          fans_who_spent:   row.fans_who_spent,
          profit:           row.profit,
          cpc:              row.cpc,
          epc:              row.epc,
          cps:              row.cps,
          aeps:             row.aeps,
          roi:              row.roi,
          source:           row.source,
          ...(isPaidGG ? {} : { amount_spent: row.amount_spent }),
        }
        // Match the specific row by both tracking_link and model (NULL-safe)
        let query = sb.from('tracking_links').update(statsOnly).eq('tracking_link', row.tracking_link as string)
        if (row.model) {
          query = query.eq('model', row.model)
        } else {
          query = query.is('model', null)
        }
        const { error } = await query
        if (error) results.errors.push(`Update: ${error.message}`)
        else results.imported++
      }))
    }

    // Write snapshots in parallel batches
    const snappedAt = new Date().toISOString()
    const snapRows = uniqueInserts.map(row => ({
      tracking_link: row.tracking_link,
      model:         row.model ?? null,
      subs_received: Number(row.subs_received) || 0,
      snapped_at:    snappedAt,
    }))
    await Promise.all(
      Array.from({ length: Math.ceil(snapRows.length / BATCH) }, (_, i) =>
        Promise.resolve(
          sb.from('tracking_snapshots').insert(snapRows.slice(i * BATCH, (i + 1) * BATCH))
        ).then(({ error }: { error: { message: string } | null }) => {
          if (error) results.errors.push(`Snapshot: ${error.message}`)
        })
      )
    )

    return Response.json(results)
  }

  return Response.json({ error: 'Unknown type' }, { status: 400 })
}
