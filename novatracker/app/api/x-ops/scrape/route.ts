import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'
import { scrapeNitter } from '@/lib/nitter'

function getISOWeek(date: Date): { week: number; year: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return {
    week: Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7),
    year: d.getUTCFullYear(),
  }
}

export async function POST(req: NextRequest) {
  const sb = getSupabase()

  // Authorization check for manual trigger (not needed for cron — cron uses GET /api/x-ops/cron)
  const body = await req.json().catch(() => ({})) as { account_id?: string }

  // Purge rows older than 14 days
  const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()
  await sb.from('radar_tweets').delete().lt('created_at', cutoff)

  // Load active accounts (optionally filtered to one)
  let query = sb.from('radar_accounts').select('*').eq('is_active', true)
  if (body.account_id) query = query.eq('id', body.account_id)
  const { data: accounts, error: accErr } = await query
  if (accErr) return Response.json({ error: accErr.message }, { status: 500 })
  if (!accounts?.length) return Response.json({ ok: true, scraped: 0, errors: [] })

  const errors: string[] = []
  let scraped = 0
  const now = new Date()
  const { week, year } = getISOWeek(now)

  for (const account of accounts) {
    try {
      const tweets = await scrapeNitter(account.username, 50)
      if (!tweets.length) continue

      const avgViews = tweets.reduce((sum, t) => sum + t.views, 0) / tweets.length

      const rows = tweets.map(t => ({
        account_id: account.id,
        tweet_id: t.tweet_id,
        tweet_text: t.tweet_text,
        views: t.views,
        likes: t.likes,
        reposts: t.reposts,
        replies: t.replies,
        posted_at: t.posted_at,
        scraped_at: now.toISOString(),
        avg_views_at_scrape: Math.round(avgViews),
        performance_score: avgViews > 0 ? Math.round((t.views / avgViews) * 100) : 0,
        week_number: week,
        year,
      }))

      // Upsert by tweet_id + account_id to avoid duplicates
      const { error: insertErr } = await sb
        .from('radar_tweets')
        .upsert(rows, { onConflict: 'account_id,tweet_id' })
      if (insertErr) {
        errors.push(`@${account.username}: ${insertErr.message}`)
      } else {
        scraped++
        // Update last scraped timestamp on account
        await sb.from('radar_accounts').update({ last_scraped_at: now.toISOString() }).eq('id', account.id)
      }
    } catch (err) {
      errors.push(`@${account.username}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return Response.json({ ok: true, scraped, errors })
}
