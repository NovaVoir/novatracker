import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const from = request.nextUrl.searchParams.get('from')
  const to = request.nextUrl.searchParams.get('to')

  if (!from || !to) return Response.json({ error: 'from and to dates required' }, { status: 400 })

  // Extend range back 5 weeks so entries whose start_date falls in the view
  // but whose week_start is earlier are still included.
  const extendedFrom = new Date(from)
  extendedFrom.setDate(extendedFrom.getDate() - 35)
  const extendedFromStr = extendedFrom.toISOString().split('T')[0]

  const { data, error } = await sb
    .from('model_weekly_tasks')
    .select('*, models(id, name, photo_url, platform)')
    .gte('week_start', extendedFromStr)
    .lte('week_start', to)
    .order('week_start', { ascending: true })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ entries: data })
}
