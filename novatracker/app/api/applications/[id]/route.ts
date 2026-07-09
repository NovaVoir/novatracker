import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

// PATCH /api/applications/[id] — update status and/or notes
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const sb     = getSupabase()
  const body   = await request.json()
  const { status, notes } = body

  const update: Record<string, unknown> = {}
  if (status !== undefined) {
    update.status      = status
    update.reviewed_at = new Date().toISOString()
  }
  if (notes !== undefined) update.notes = notes

  if (Object.keys(update).length === 0) {
    return Response.json({ error: 'Nothing to update' }, { status: 400 })
  }

  const { error } = await sb
    .from('model_applications')
    .update(update)
    .eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
