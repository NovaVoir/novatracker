import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { startOfMonth, endOfMonth, subMonths, format, getDaysInMonth } from 'date-fns'

export async function GET(request: NextRequest) {
  const period = request.nextUrl.searchParams.get('period') ?? 'current'
  const sb = getSupabase()
  const today = new Date()

  let dateFrom: string
  let dateTo: string
  let dayOfMonth: number
  let daysInMonth: number

  if (period === 'last_month') {
    const lastMonth = subMonths(today, 1)
    dateFrom    = format(startOfMonth(lastMonth), 'yyyy-MM-dd')
    dateTo      = format(endOfMonth(lastMonth),   'yyyy-MM-dd')
    daysInMonth = getDaysInMonth(lastMonth)
    dayOfMonth  = daysInMonth // full completed month
  } else {
    dateFrom    = format(startOfMonth(today), 'yyyy-MM-dd')
    dateTo      = format(today,               'yyyy-MM-dd')
    dayOfMonth  = today.getDate()
    daysInMonth = getDaysInMonth(today)
  }

  const allRows: Array<{ model_name: string; platform: string; total_earnings_gross: number }> = []
  for (let p = 0; ; p += 1000) {
    const { data, error } = await sb
      .from('revenue_daily')
      .select('model_name,platform,total_earnings_gross')
      .gte('date', dateFrom)
      .lte('date', dateTo)
      .range(p, p + 999)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    if (!data || data.length === 0) break
    allRows.push(...data)
    if (data.length < 1000) break
  }

  // Aggregate by model → platform → gross (net = gross * 0.8, computed on client)
  const result: Record<string, Record<string, { gross: number }>> = {}
  for (const row of allRows) {
    const m = row.model_name
    const pl = row.platform
    if (!result[m]) result[m] = {}
    if (!result[m][pl]) result[m][pl] = { gross: 0 }
    result[m][pl].gross += Number(row.total_earnings_gross) || 0
  }

  return Response.json({ data: result, dayOfMonth, daysInMonth })
}
