import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

export const runtime = 'nodejs'

// Keys are stored as "rawKey|YYYY-MM-DD" so one table column handles everything

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get('date') ?? new Date().toISOString().slice(0, 10)
  const sb = getSupabase()
  const { data, error } = await sb
    .from('recruitment_checklist')
    .select('check_key')
    .like('check_key', `%|${date}`)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  // Strip the date suffix before returning
  const keys = (data ?? []).map((r: { check_key: string }) => r.check_key.replace(/\|[^|]+$/, ''))
  return Response.json({ keys })
}

export async function POST(req: NextRequest) {
  const { key, date, checked } = await req.json()
  if (!key || !date) return Response.json({ error: 'key and date required' }, { status: 400 })

  const fullKey = `${key}|${date}`
  const sb = getSupabase()

  if (checked) {
    const { error } = await sb
      .from('recruitment_checklist')
      .upsert({ check_key: fullKey }, { onConflict: 'check_key' })
    if (error) {
      console.log('UPSERT error:', JSON.stringify(error))
      return Response.json({ error: error.message }, { status: 500 })
    }
  } else {
    const { error } = await sb
      .from('recruitment_checklist')
      .delete()
      .eq('check_key', fullKey)
    if (error) {
      console.log('DELETE error:', JSON.stringify(error))
      return Response.json({ error: error.message }, { status: 500 })
    }
  }

  return Response.json({ ok: true })
}
