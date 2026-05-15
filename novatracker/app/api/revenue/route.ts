import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { subDays, format } from 'date-fns'

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const date = searchParams.get('date')
  const days = searchParams.get('days')

  if (date) {
    const { data, error } = await supabase
      .from('revenue_daily')
      .select('*')
      .eq('date', date)
      .limit(1)
      .maybeSingle()

    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ data })
  }

  if (days) {
    const since = format(subDays(new Date(), parseInt(days)), 'yyyy-MM-dd')
    const { data, error } = await supabase
      .from('revenue_daily')
      .select('*')
      .gte('date', since)
      .order('date', { ascending: true })

    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ data: data || [] })
  }

  const { data, error } = await supabase
    .from('revenue_daily')
    .select('*')
    .order('date', { ascending: false })
    .limit(100)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ data: data || [] })
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { date, model, of_main, of_creator, fansly } = body

  const { data, error } = await supabase
    .from('revenue_daily')
    .upsert({ date, model: model || null, of_main: of_main || 0, of_creator: of_creator || 0, fansly: fansly || 0 }, {
      onConflict: 'date,model',
    })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ data })
}
