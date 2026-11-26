import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

export async function GET() {
  const sb = getSupabase()
  const [rotaRes, pairingsRes, imagesRes, creatorsRes, modelsRes] = await Promise.all([
    sb.from('promotions_rota').select('*').eq('active', true).order('sort_order'),
    sb.from('promotions_pairings').select('*'),
    sb.from('promotions_images').select('*').order('image_index'),
    sb.from('creators').select('name, color, photo_url').order('name'),
    sb.from('models').select('name, photo_url').order('name'),
  ])

  // Build name→photo map: creators first, models as fallback
  const photoMap: Record<string, string | null> = {}
  for (const m of (modelsRes.data ?? []) as { name: string; photo_url: string | null }[]) {
    if (m.photo_url) photoMap[m.name] = m.photo_url
  }
  for (const c of (creatorsRes.data ?? []) as { name: string; photo_url: string | null }[]) {
    if (c.photo_url) photoMap[c.name] = c.photo_url
  }

  const rotaNames = (rotaRes.data ?? []).map((r: { creator_name: string }) => r.creator_name)
  const activeCreators = rotaNames.map((name: string) => ({
    name,
    color: '#6366f1',
    photo_url: photoMap[name] ?? null,
  }))

  return Response.json({
    creators:       rotaRes.data ?? [],
    pairings:       pairingsRes.data ?? [],
    images:         imagesRes.data ?? [],
    activeCreators,
    error:          rotaRes.error?.message ?? pairingsRes.error?.message ?? imagesRes.error?.message ?? null,
  })
}

export async function POST(req: NextRequest) {
  const sb   = getSupabase()
  const body = await req.json() as {
    creator_name: string
    mm_schedule: 'MWF' | 'TTS'
    outbound: Array<{ promoter: string; promoted: string; tracking_link: string }>
    inbound:  Array<{ promoter: string; promoted: string; tracking_link: string }>
    images:   Array<{ image_index: number; image_url: string }>
    tone?: string
    concept_offset?: number
  }

  // Get current max sort_order
  const { data: maxRow } = await sb.from('promotions_rota').select('sort_order').order('sort_order', { ascending: false }).limit(1).single()
  const nextOrder = ((maxRow?.sort_order ?? -1) as number) + 1

  const { error: rotaErr } = await sb.from('promotions_rota').insert({
    creator_name:   body.creator_name,
    mm_schedule:    body.mm_schedule,
    sort_order:     nextOrder,
    tone:           body.tone ?? 'A',
    concept_offset: body.concept_offset ?? 0,
  })
  if (rotaErr) return Response.json({ error: rotaErr.message }, { status: 500 })

  const pairings = [...body.outbound, ...body.inbound]
  if (pairings.length) {
    const { error: pErr } = await sb.from('promotions_pairings').upsert(pairings, { onConflict: 'promoter,promoted' })
    if (pErr) return Response.json({ error: pErr.message }, { status: 500 })
  }

  if (body.images.length) {
    const rows = body.images.map(img => ({ creator_name: body.creator_name, image_index: img.image_index, image_url: img.image_url }))
    const { error: iErr } = await sb.from('promotions_images').upsert(rows, { onConflict: 'creator_name,image_index' })
    if (iErr) return Response.json({ error: iErr.message }, { status: 500 })
  }

  return Response.json({ ok: true })
}

export async function PATCH(req: NextRequest) {
  const sb   = getSupabase()
  const body = await req.json() as { promoter: string; promoted: string; tracking_link: string }
  const { error } = await sb.from('promotions_pairings')
    .update({ tracking_link: body.tracking_link })
    .eq('promoter', body.promoter).eq('promoted', body.promoted)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

export async function PUT(req: NextRequest) {
  const sb   = getSupabase()
  const body = await req.json() as {
    creator_name: string
    mm_schedule?: 'MWF' | 'TTS'
    tone?: string
  }
  const updates: Record<string, unknown> = {}
  if (body.mm_schedule) updates.mm_schedule = body.mm_schedule
  if (body.tone)        updates.tone        = body.tone
  if (Object.keys(updates).length === 0) return Response.json({ ok: true })
  const { error } = await sb.from('promotions_rota').update(updates).eq('creator_name', body.creator_name)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
