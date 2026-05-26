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

  return Response.json({ rows: allRows })
}
