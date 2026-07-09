import { NextRequest } from 'next/server'
import { getCreators } from '@/lib/infloww'
import { MODEL_NAMES } from '@/lib/models.config'

export const runtime = 'nodejs'

const BASE = 'https://openapi.infloww.com'
const OID  = process.env.INFLOWW_OID ?? '809501426974725'

function h() {
  return { Authorization: process.env.INFLOWW_API_KEY!, 'x-oid': OID, Accept: 'application/json' }
}

async function fetchAll(path: string, params: string): Promise<unknown[]> {
  const results: unknown[] = []
  let cursor: string | undefined
  while (true) {
    const sp = `${params}${cursor ? `&cursor=${cursor}` : ''}&limit=100`
    const res  = await fetch(`${BASE}${path}?${sp}`, { headers: h() })
    if (!res.ok) break
    const json = await res.json()
    results.push(...(json?.data?.list ?? []))
    if (!json.hasMore) break
    cursor = json.cursor
  }
  return results
}

function matchModel(name: string, userName: string): string | null {
  const sources = [name, userName].map(s => s?.toLowerCase() ?? '')
  for (const model of MODEL_NAMES) {
    if (sources.some(s => s.includes(model.toLowerCase()))) return model
  }
  return null
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const model = searchParams.get('model')

  try {
    const creators = await getCreators()

    // If a specific model is requested, find that creator
    let targetCreators = creators
    if (model) {
      targetCreators = creators.filter(c =>
        matchModel(c.name, c.userName) === model
      )
      if (!targetCreators.length) {
        return Response.json({ error: `No Infloww creator found for model: ${model}` }, { status: 404 })
      }
    }

    const end   = new Date().toISOString()
    const start = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
    const timeParams = `startTime=${encodeURIComponent(start)}&endTime=${encodeURIComponent(end)}`

    const results = await Promise.all(
      targetCreators.map(async creator => {
        const modelName = matchModel(creator.name, creator.userName)
        const params    = `creatorId=${creator.id}&${timeParams}`

        const [autoMsgs, rawPmms] = await Promise.all([
          fetchAll('/v1/automated-messages', params),
          fetchAll('/v1/priority-mass-messages', params),
        ])

        // Normalise PMM structure: API returns `collection` (object) instead of `collections` (array)
        // and `message` instead of `messages` inside each collection
        const pmms = rawPmms.map((pmm: unknown) => {
          const p = pmm as Record<string, unknown>
          let collections: unknown[]
          if (Array.isArray(p.collections)) {
            collections = p.collections
          } else if (p.collection && typeof p.collection === 'object') {
            collections = [p.collection]
          } else {
            collections = []
          }
          // Normalise message → messages inside each collection
          collections = collections.map((col: unknown) => {
            const c = col as Record<string, unknown>
            return {
              ...c,
              messages: Array.isArray(c.messages) ? c.messages : Array.isArray(c.message) ? c.message : [],
            }
          })
          return { ...p, collections }
        })

        return { model: modelName ?? creator.name, creatorId: creator.id, autoMsgs, pmms }
      })
    )

    // If fetching all models, return a summary per model
    // If fetching one model, return full detail
    if (model) {
      return Response.json(results[0] ?? {})
    }

    return Response.json({
      models: results.map(r => ({
        model: r.model,
        creatorId: r.creatorId,
        autoMsgCount: r.autoMsgs.length,
        pmmCount: r.pmms.length,
      }))
    })
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 })
  }
}
