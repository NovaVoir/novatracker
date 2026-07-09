import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const type = request.nextUrl.searchParams.get('type')
  if (!type) return Response.json({ error: 'type required' }, { status: 400 })

  const allRows = []
  for (let p = 0; ; p += 1000) {
    const { data, error } = await sb
      .from('tracking_links')
      .select('*')
      .eq('assigned_to', type)
      .order('start_date', { ascending: false })
      .range(p, p + 999)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    if (!data || data.length === 0) break
    allRows.push(...data)
    if (data.length < 1000) break
  }

  // For swap type, merge subs_delivered from the swaps table (matched by tracking_link)
  if (type === 'swap') {
    const { data: swapsData } = await sb
      .from('swaps')
      .select('tracking_link, subs_delivered, subs_updated_at, partner_name, telegram_handle')
    const swapMap: Record<string, { subs_delivered: number; subs_updated_at: string | null; partner: string }> = {}
    for (const s of swapsData ?? []) {
      if (s.tracking_link) {
        swapMap[s.tracking_link] = {
          subs_delivered: s.subs_delivered ?? 0,
          subs_updated_at: s.subs_updated_at ?? null,
          partner: s.telegram_handle ?? s.partner_name ?? '',
        }
      }
    }
    for (const row of allRows) {
      const match = row.tracking_link ? swapMap[row.tracking_link] : null
      row.subs_delivered    = match?.subs_delivered ?? 0
      row.subs_updated_at   = match?.subs_updated_at ?? null
      row.swap_partner      = match?.partner ?? null
    }
  }

  return Response.json({ rows: allRows }, { headers: { 'Cache-Control': 'no-store' } })
}
