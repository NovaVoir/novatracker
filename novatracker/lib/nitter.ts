export type ScrapedTweet = {
  tweet_id: string
  tweet_text: string
  views: number
  likes: number
  reposts: number
  replies: number
  posted_at: string | null
}

function parseCount(raw: string): number {
  if (!raw) return 0
  const s = raw.trim().replace(/,/g, '')
  if (s.endsWith('K')) return Math.round(parseFloat(s) * 1000)
  if (s.endsWith('M')) return Math.round(parseFloat(s) * 1_000_000)
  return parseInt(s) || 0
}

function parsePage(html: string, username: string): { tweets: ScrapedTweet[]; nextCursor: string | null } {
  const tweets: ScrapedTweet[] = []

  // Split on timeline-item boundaries
  const itemRe = /<div class="timeline-item[^"]*">([\s\S]*?)(?=<div class="timeline-item|<div class="show-more|$)/g
  let m: RegExpExecArray | null
  while ((m = itemRe.exec(html)) !== null) {
    const chunk = m[1]

    // Skip retweets/quotes (no original content to track)
    if (/class="retweet-header"/.test(chunk)) continue

    // Tweet ID from status URL
    const idMatch = chunk.match(new RegExp(`/${username}/status/(\\d+)`, 'i'))
    if (!idMatch) continue
    const tweet_id = idMatch[1]

    // Text
    const textMatch = chunk.match(/<div class="tweet-content[^"]*"[^>]*>([\s\S]*?)<\/div>/)
    const tweet_text = textMatch ? textMatch[1].replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim() : ''

    // Date from title attribute
    const dateMatch = chunk.match(/title="([^"]+UTC)"/)
    const posted_at = dateMatch ? new Date(dateMatch[1]).toISOString() : null

    // Stats — order is replies, reposts, likes, views
    const statCounts = [...chunk.matchAll(/<span class="tweet-stat-count">([^<]*)<\/span>/g)].map(x => parseCount(x[1]))
    const replies  = statCounts[0] ?? 0
    const reposts  = statCounts[1] ?? 0
    const likes    = statCounts[2] ?? 0
    const views    = statCounts[3] ?? 0

    tweets.push({ tweet_id, tweet_text, views, likes, reposts, replies, posted_at })
  }

  // Pagination cursor
  const cursorMatch = html.match(/href="\/[^?]+\?cursor=([^"&]+)"/)
  const nextCursor = cursorMatch ? decodeURIComponent(cursorMatch[1]) : null

  return { tweets, nextCursor }
}

export async function scrapeNitter(username: string, maxTweets = 50): Promise<ScrapedTweet[]> {
  const base = (process.env.NITTER_INSTANCE_URL ?? '').replace(/\/$/, '')
  if (!base) throw new Error('NITTER_INSTANCE_URL not configured')

  const collected: ScrapedTweet[] = []
  let cursor: string | null = null
  let pages = 0

  while (collected.length < maxTweets && pages < 4) {
    const url = cursor
      ? `${base}/${username}?cursor=${encodeURIComponent(cursor)}`
      : `${base}/${username}`

    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NovaTracker/1.0)' },
      cache: 'no-store',
    })
    if (!res.ok) throw new Error(`Nitter ${res.status} for @${username}`)

    const html = await res.text()
    const { tweets, nextCursor } = parsePage(html, username)
    collected.push(...tweets)
    pages++

    if (!nextCursor || tweets.length === 0) break
    cursor = nextCursor
  }

  return collected.slice(0, maxTweets)
}
