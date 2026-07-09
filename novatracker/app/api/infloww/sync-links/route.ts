import { getCreators, getLinks, centsToUSD } from '@/lib/infloww'
import { getSupabase } from '@/lib/supabase'
import { MODEL_NAMES } from '@/lib/models.config'

export const runtime = 'nodejs'

function matchModel(creatorName: string, userName: string, nickName: string): string | null {
  const sources = [creatorName, userName, nickName].map(s => s?.toLowerCase() ?? '')
  for (const model of MODEL_NAMES) {
    const m = model.toLowerCase()
    if (sources.some(s => s.includes(m))) return model
  }
  return null
}

export async function GET() {
  try {
    const sb = getSupabase()
    const creators = await getCreators()
    const now = new Date().toISOString()

    let updated = 0
    let snapRows: { tracking_link: string; model: string | null; subs_received: number; snapped_at: string }[] = []

    for (const creator of creators) {
      const modelName = matchModel(creator.name, creator.userName, creator.nickName)
      if (!modelName) continue

      // Fetch all link types
      const [campaigns, trials, tracking] = await Promise.all([
        getLinks(creator.id, 'CAMPAIGN').catch(() => []),
        getLinks(creator.id, 'TRIAL').catch(() => []),
        getLinks(creator.id, 'TRACKING').catch(() => []),
      ])

      const allLinks = [...campaigns, ...trials, ...tracking]

      for (const link of allLinks) {
        if (!link.message) continue

        const stats = {
          subs_received: link.subCount ?? 0,
          earnings:      centsToUSD(link.earningsGross ?? 0),
          fans_who_spent: link.payingFansCount ?? 0,
        }

        // Update by (tracking_link, model) — preserve assigned_to and amount_spent
        let q = sb.from('tracking_links')
          .update(stats)
          .eq('tracking_link', link.message)
          .eq('model', modelName)

        const { error } = await q
        if (!error) {
          updated++
          snapRows.push({ tracking_link: link.message, model: modelName, subs_received: link.subCount ?? 0, snapped_at: now })
        }
      }
    }

    // Write snapshots
    if (snapRows.length > 0) {
      await sb.from('tracking_snapshots').insert(snapRows)
    }

    return Response.json({ ok: true, updated, syncedAt: now })
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 })
  }
}
