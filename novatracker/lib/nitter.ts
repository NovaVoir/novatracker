export type ScrapedTweet = {
  tweet_id: string
  tweet_text: string
  views: number
  likes: number
  reposts: number
  replies: number
  posted_at: string | null
}

// X syndication API — used by Twitter's own embed widget, no auth needed
// Returns up to ~20 tweets per call; we fetch multiple cursors for 50
export async function scrapeNitter(username: string, maxTweets = 50): Promise<ScrapedTweet[]> {
  const collected: ScrapedTweet[] = []
  let cursor: string | undefined

  while (collected.length < maxTweets) {
    const url = new URL(`https://syndication.twitter.com/srv/timeline-profile/screen-name/${username}`)
    url.searchParams.set('count', '20')
    url.searchParams.set('includeAvailability', 'true')
    if (cursor) url.searchParams.set('cursor', cursor)

    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Referer': 'https://twitter.com/',
        'Origin': 'https://twitter.com',
      },
      cache: 'no-store',
    })

    if (!res.ok) {
      const text = await res.text()
      throw new Error(`X syndication API ${res.status} for @${username}: ${text.slice(0, 100)}`)
    }

    const data = await res.json()

    // Extract tweets from the response
    const entries: unknown[] = data?.timeline?.entries ?? data?.entries ?? []
    if (entries.length === 0) break

    let nextCursor: string | undefined
    for (const entry of entries) {
      const e = entry as Record<string, unknown>
      // Cursor entry
      if (typeof e.cursor === 'string') { nextCursor = e.cursor; continue }

      const tweet = (e.content as Record<string, unknown>)?.tweet as Record<string, unknown> | undefined
        ?? e.tweet as Record<string, unknown> | undefined
      if (!tweet) continue

      const id = String(tweet.id_str ?? tweet.id ?? '')
      if (!id) continue

      const text = String(tweet.full_text ?? tweet.text ?? '')
      const likes   = Number(tweet.favorite_count ?? 0)
      const reposts = Number(tweet.retweet_count ?? 0)
      const replies = Number(tweet.reply_count ?? 0)
      const views   = Number((tweet.views as Record<string, unknown>)?.count ?? 0)
      const postedAt = tweet.created_at ? new Date(String(tweet.created_at)).toISOString() : null

      collected.push({ tweet_id: id, tweet_text: text, views, likes, reposts, replies, posted_at: postedAt })
    }

    if (!nextCursor || collected.length >= maxTweets) break
    cursor = nextCursor
  }

  return collected.slice(0, maxTweets)
}
