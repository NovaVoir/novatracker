import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, subMonths, format, subDays } from 'date-fns'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = request.nextUrl
  const period = searchParams.get('period') ?? 'month'
  const model = searchParams.get('model') ?? 'all'
  const platforms = searchParams.get('platforms') ?? 'onlyfans_1st,onlyfans_2nd'

  const today = new Date()
  let dateFrom: string
  let dateTo: string

  const fromParam = searchParams.get('from')
  const toParam = searchParams.get('to')

  if (fromParam && toParam) {
    dateFrom = fromParam
    dateTo = toParam
  } else if (period === 'yesterday') {
    dateFrom = dateTo = format(subDays(today, 1), 'yyyy-MM-dd')
  } else if (period === 'day') {
    dateFrom = dateTo = format(today, 'yyyy-MM-dd')
  } else if (period === 'week') {
    dateFrom = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
    dateTo = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  } else if (period === 'last_month') {
    const lastMonth = subMonths(today, 1)
    dateFrom = format(startOfMonth(lastMonth), 'yyyy-MM-dd')
    dateTo = format(endOfMonth(lastMonth), 'yyyy-MM-dd')
  } else {
    dateFrom = format(startOfMonth(today), 'yyyy-MM-dd')
    dateTo = format(endOfMonth(today), 'yyyy-MM-dd')
  }

  const platformList = platforms.split(',').filter(Boolean)

  let query = sb
    .from('revenue_daily')
    .select('*')
    .gte('date', dateFrom)
    .lte('date', dateTo)
    .in('platform', platformList)
    .order('date', { ascending: true })

  if (model !== 'all') query = query.eq('model_name', model)

  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })

  // 30-day trend for charts
  const thirtyDaysAgo = format(subDays(today, 30), 'yyyy-MM-dd')
  let trendQuery = sb
    .from('revenue_daily')
    .select('date,model_name,platform,total_earnings_gross,tips_gross,message_gross,subscription_gross,new_fans')
    .gte('date', thirtyDaysAgo)
    .in('platform', platformList)
    .order('date', { ascending: true })

  if (model !== 'all') trendQuery = trendQuery.eq('model_name', model)

  const { data: trendData, error: trendError } = await trendQuery
  if (trendError) return Response.json({ error: trendError.message }, { status: 500 })

  return Response.json({ rows: data ?? [], trendRows: trendData ?? [], dateFrom, dateTo })
}
