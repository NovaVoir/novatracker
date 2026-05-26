import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

// GET /api/model-links — returns all stored tracking links
export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('model_tracking_links')
    .select('*')
    .order('promoted_model')

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

// POST /api/model-links — upsert one (promoted_model, on_account) tracking link
export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()
  const { promoted_model, on_account, tracking_link, label } = body

  if (!promoted_model || !on_account) {
    return Response.json({ error: 'promoted_model and on_account required' }, { status: 400 })
  }

  const { error } = await sb
    .from('model_tracking_links')
    .upsert(
      {
        promoted_model,
        on_account,
        tracking_link: tracking_link ?? '',
        label: label ?? '',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'promoted_model,on_account' },
    )

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
