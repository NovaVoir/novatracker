import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

const SEED_ACCOUNTS = [
  { username: 'sophieraiin',   display_name: 'Sophie Rain',      category: 'Mainstream Creator' },
  { username: 'pinkchyu',      display_name: 'Pinkchyu',         category: 'Gaming/Cosplay' },
  { username: 'SKYWAlFU',      display_name: 'Skywaifu',         category: 'Gaming/Cosplay' },
  { username: 'aishahsofey',   display_name: 'Aishah Sofey',     category: 'Mainstream Creator' },
  { username: 'daphwaifu',     display_name: 'Daphwaifu',        category: 'Gaming/Cosplay' },
  { username: 'BellaRamaTV',   display_name: 'Bella Rama',       category: 'Lifestyle/Personality' },
  { username: 'akariphobiaa',  display_name: 'Akariphobia',      category: 'Gaming/Cosplay' },
  { username: 'PiperRockelle', display_name: 'Piper Rockelle',   category: 'Lifestyle/Personality' },
  { username: 'juliafilippo_', display_name: 'Julia Filippo',    category: 'Mainstream Creator' },
  { username: 'cherrycrushTV', display_name: 'Cherry Crush',     category: 'Gaming/Cosplay' },
  { username: 'swfx_waifu',   display_name: 'SWFX Waifu',       category: 'Gaming/Cosplay' },
]

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb.from('radar_accounts').select('*').order('created_at')
  if (error) return Response.json({ error: error.message }, { status: 500 })

  // Auto-seed on first load
  if (!error && (!data || data.length === 0)) {
    await sb.from('radar_accounts').insert(SEED_ACCOUNTS)
    const { data: seeded } = await sb.from('radar_accounts').select('*').order('created_at')
    return Response.json(seeded ?? [])
  }

  return Response.json(data)
}

export async function POST(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json() as { username: string; display_name: string; category: string }

  const { count } = await sb
    .from('radar_accounts')
    .select('*', { count: 'exact', head: true })
    .eq('is_active', true)
  if ((count ?? 0) >= 20) {
    return Response.json({ error: 'Maximum 20 active accounts reached' }, { status: 400 })
  }

  const { data, error } = await sb
    .from('radar_accounts')
    .insert({ ...body, is_active: true })
    .select()
    .single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}
