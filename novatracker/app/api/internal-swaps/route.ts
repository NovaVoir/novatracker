import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const date = request.nextUrl.searchParams.get('date')
  if (!date) return Response.json({ error: 'date required' }, { status: 400 })

  const { data, error } = await sb
    .from('internal_swaps_completions')
    .select('*')
    .eq('date', date)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ completions: data || [] })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { date, account_model, slot_index, promo_link, done } = body

  if (!date || !account_model || slot_index === undefined) {
    return Response.json({ error: 'date, account_model, slot_index required' }, { status: 400 })
  }

  const { error } = await sb
    .from('internal_swaps_completions')
    .upsert(
      {
        date,
        account_model,
        slot_index,
        promo_link: promo_link ?? '',
        done: done ?? false,
      },
      { onConflict: 'date,account_model,slot_index' }
    )

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
