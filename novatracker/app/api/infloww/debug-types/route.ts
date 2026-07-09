import { getSupabase } from '@/lib/supabase'

export const runtime = 'nodejs'

export async function GET() {
  const sb = getSupabase()

  // Show all revenue_daily rows for July 2 grouped by platform
  const { data, error } = await sb
    .from('revenue_daily')
    .select('date,model_name,platform,total_earnings_gross,message_gross,tips_gross,subscription_gross,posts_gross')
    .eq('date', '2026-07-02')
    .order('platform')
    .order('model_name')

  if (error) return Response.json({ error: error.message }, { status: 500 })

  // Summarise by platform
  const byPlatform: Record<string, number> = {}
  for (const row of data ?? []) {
    byPlatform[row.platform] = (byPlatform[row.platform] ?? 0) + row.total_earnings_gross
  }

  return Response.json({ date: '2026-07-02', byPlatform, rows: data })
}
