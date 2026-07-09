import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb.from('chatter_teams').select('*')
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ teams: data ?? [] })
}

export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const { employee_name, team } = await request.json()
  if (!employee_name) return Response.json({ error: 'employee_name required' }, { status: 400 })

  const { error } = await sb
    .from('chatter_teams')
    .upsert({ employee_name, team }, { onConflict: 'employee_name' })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
