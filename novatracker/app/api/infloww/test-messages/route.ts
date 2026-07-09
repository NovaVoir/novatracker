import { getCreators } from '@/lib/infloww'

export const runtime = 'nodejs'

const BASE    = 'https://openapi.infloww.com'
const OID     = process.env.INFLOWW_OID ?? '809501426974725'

function h() {
  return {
    Authorization: process.env.INFLOWW_API_KEY!,
    'x-oid': OID,
    Accept: 'application/json',
  }
}

export async function GET() {
  try {
    const creators = await getCreators()
    if (!creators.length) return Response.json({ error: 'No creators found' }, { status: 404 })

    // Go back 90 days to find creators with actual message data
    const end   = new Date().toISOString()
    const start = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
    const params = `startTime=${encodeURIComponent(start)}&endTime=${encodeURIComponent(end)}&limit=2`

    // Try each creator until we find one with data
    for (const creator of creators) {
      const [autoRes, pmmRes] = await Promise.all([
        fetch(`${BASE}/v1/automated-messages?creatorId=${creator.id}&${params}`, { headers: h() }),
        fetch(`${BASE}/v1/priority-mass-messages?creatorId=${creator.id}&${params}`, { headers: h() }),
      ])

      const auto = await autoRes.json()
      const pmm  = await pmmRes.json()

      const hasAuto = (auto?.data?.list?.length ?? 0) > 0
      const hasPmm  = (pmm?.data?.list?.length ?? 0) > 0

      if (hasAuto || hasPmm) {
        return Response.json({
          creator: { id: creator.id, name: creator.name },
          automatedMessages: auto,
          priorityMassMessages: pmm,
        })
      }
    }

    return Response.json({
      note: 'No creators had automated messages or PMMs in the last 90 days',
      creatorsChecked: creators.map(c => c.name),
    })
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 })
  }
}
