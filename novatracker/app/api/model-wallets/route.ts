import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export const runtime = 'nodejs'

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb.from('model_wallets').select('*').order('model_name')
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ wallets: data ?? [] })
}

export async function POST(req: NextRequest) {
  const { model_name, wallet_address, coin_type, network } = await req.json()
  if (!model_name) return Response.json({ error: 'model_name required' }, { status: 400 })

  const sb = getSupabase()
  const { error } = await sb.from('model_wallets').upsert(
    { model_name, wallet_address: wallet_address ?? '', coin_type: coin_type ?? 'USDT', network: network ?? 'TRC20', updated_at: new Date().toISOString() },
    { onConflict: 'model_name' }
  )
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
