import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()

  const [{ data, error }, { data: accounts }] = await Promise.all([
    sb.from('staff_weekly_pay').select('*').order('year', { ascending: false }).order('week_number', { ascending: false }).order('staff_name', { ascending: true }),
    sb.from('staff_accounts').select('staff_name, crypto_address'),
  ])

  if (error) return Response.json({ error: error.message }, { status: 500 })

  // Build wallet lookup from the canonical staff_accounts source
  const walletMap: Record<string, string | null> = {}
  for (const acc of (accounts ?? [])) {
    if (acc.staff_name) walletMap[acc.staff_name] = acc.crypto_address ?? null
  }

  // Overlay canonical wallet onto every weekly pay record
  const rows = (data ?? []).map((r: Record<string, unknown>) => ({
    ...r,
    crypto_address: (acc => acc !== undefined ? acc : r.crypto_address)(walletMap[r.staff_name as string]),
  }))

  return Response.json(rows)
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { records } = body

  if (!Array.isArray(records) || records.length === 0) {
    return Response.json({ error: 'records array required' }, { status: 400 })
  }

  const { error, count } = await sb
    .from('staff_weekly_pay')
    .upsert(records, { onConflict: 'staff_name,year,week_number', count: 'exact' })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true, count })
}

export async function PATCH(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { id, ...patch } = body

  const { error } = await sb
    .from('staff_weekly_pay')
    .update(patch)
    .eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

export async function DELETE(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')

  if (!id) return Response.json({ error: 'id required' }, { status: 400 })

  const { error } = await sb
    .from('staff_weekly_pay')
    .delete()
    .eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
