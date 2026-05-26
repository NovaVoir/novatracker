import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const type = request.nextUrl.searchParams.get('type')
  if (!type) return Response.json({ error: 'type required' }, { status: 400 })

  // Get all tracking links assigned to this type
  const allLinks: Array<{ tracking_link: string; model: string | null }> = []
  for (let p = 0; ; p += 1000) {
    const { data } = await sb.from('tracking_links')
      .select('tracking_link,model')
      .eq('assigned_to', type)
      .range(p, p + 999)
    if (!data || data.length === 0) break
    allLinks.push(...data)
    if (data.length < 1000) break
  }

  if (!allLinks.length) return Response.json({ snapshots: {} })

  const linkKeys = allLinks.map(l => l.tracking_link)

  // Fetch snapshots in batches (Supabase .in() limit)
  const allSnaps: Array<{ tracking_link: string; subs_received: number; snapped_at: string }> = []
  const BATCH = 200
  for (let i = 0; i < linkKeys.length; i += BATCH) {
    const { data } = await sb
      .from('tracking_snapshots')
      .select('tracking_link,subs_received,snapped_at')
      .in('tracking_link', linkKeys.slice(i, i + BATCH))
      .order('snapped_at', { ascending: true })
    if (data) allSnaps.push(...data)
  }

  // Group by tracking_link
  const snapshots: Record<string, { model: string | null; points: Array<{ subs_received: number; snapped_at: string }> }> = {}
  for (const link of allLinks) {
    snapshots[link.tracking_link] = { model: link.model, points: [] }
  }
  for (const snap of allSnaps) {
    snapshots[snap.tracking_link]?.points.push({ subs_received: snap.subs_received, snapped_at: snap.snapped_at })
  }

  return Response.json({ snapshots })
}
