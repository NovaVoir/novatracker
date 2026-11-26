import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

function getISOWeek(date: Date): { week: number; year: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return {
    week: Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7),
    year: d.getUTCFullYear(),
  }
}

export async function GET(req: Request) {
  const sb = getSupabase()
  const { searchParams } = new URL(req.url)
  const period = searchParams.get('period') ?? 'this' // 'this' | 'last'
  const limit = parseInt(searchParams.get('limit') ?? '10')

  const now = new Date()
  let { week, year } = getISOWeek(now)
  if (period === 'last') {
    week -= 1
    if (week === 0) { year -= 1; week = 52 }
  }

  const { data, error } = await sb
    .from('radar_tweets')
    .select('*, radar_accounts(username, display_name, category)')
    .eq('week_number', week)
    .eq('year', year)
    .order('performance_score', { ascending: false })
    .limit(limit)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}
