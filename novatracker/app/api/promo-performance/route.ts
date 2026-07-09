import { getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()

  // Fetch all tracking links assigned to internal swaps
  const PAGE = 1000
  const allRows: {
    tracking_link: string
    model: string | null
    subs_received: number
    earnings: number
    clicks: number
    fans_who_spent: number
    profit: number
    amount_spent: number
  }[] = []

  for (let page = 0; ; page++) {
    const { data, error } = await sb
      .from('tracking_links')
      .select('tracking_link, model, subs_received, earnings, clicks, fans_who_spent, profit, amount_spent')
      .eq('assigned_to', 'internal_swap')
      .range(page * PAGE, (page + 1) * PAGE - 1)

    if (error) return Response.json({ error: error.message }, { status: 500 })
    if (!data || data.length === 0) break
    allRows.push(...data)
    if (data.length < PAGE) break
  }

  // Aggregate by (model, tracking_link) — keep individual links so the matrix views work
  // Also aggregate totals per model
  const byModel: Record<string, {
    subs_received: number
    earnings: number
    clicks: number
    fans_who_spent: number
    profit: number
    amount_spent: number
    links: { tracking_link: string; subs_received: number; earnings: number; clicks: number; profit: number; amount_spent: number }[]
  }> = {}

  for (const row of allRows) {
    const model = row.model ?? 'Unknown'
    if (!byModel[model]) {
      byModel[model] = { subs_received: 0, earnings: 0, clicks: 0, fans_who_spent: 0, profit: 0, amount_spent: 0, links: [] }
    }
    byModel[model].subs_received  += row.subs_received  ?? 0
    byModel[model].earnings       += row.earnings       ?? 0
    byModel[model].clicks         += row.clicks         ?? 0
    byModel[model].fans_who_spent += row.fans_who_spent ?? 0
    byModel[model].profit         += row.profit         ?? 0
    byModel[model].amount_spent   += row.amount_spent   ?? 0
    byModel[model].links.push({
      tracking_link: row.tracking_link,
      subs_received: row.subs_received ?? 0,
      earnings:      row.earnings      ?? 0,
      clicks:        row.clicks        ?? 0,
      profit:        row.profit        ?? 0,
      amount_spent:  row.amount_spent  ?? 0,
    })
  }

  // Return one entry per model (promoted_model = model, on_account = 'All')
  // plus individual link entries so pair-level views can drill down
  const result = Object.entries(byModel).map(([model, stats]) => ({
    promoted_model: model,
    on_account:     'All',
    tracking_link:  stats.links[0]?.tracking_link ?? '',
    has_link:       stats.links.length > 0,
    has_data:       stats.subs_received > 0 || stats.earnings > 0,
    link_count:     stats.links.length,
    subs_received:  stats.subs_received,
    earnings:       stats.earnings,
    clicks:         stats.clicks,
    fans_who_spent: stats.fans_who_spent,
    profit:         stats.profit,
    amount_spent:   stats.amount_spent,
    links:          stats.links,
  }))

  return Response.json(result)
}
