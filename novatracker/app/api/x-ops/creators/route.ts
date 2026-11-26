import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'
import { scrapeNitter } from '@/lib/nitter'

const VOICE_PROMPT = `You are analysing tweets from a content creator to build a voice profile. Given the following tweets, extract and return a JSON object with these exact fields:
- vocabulary: array of words/phrases she uses naturally
- tone: array of 3-5 descriptors
- themes: array of recurring topics or references
- audience_address: how she speaks to fans (e.g. "darlings", "babe", or "nothing specific")
- never_says: words or styles that feel out of character
- voice_summary: one paragraph describing her posting style and personality as if briefing a copywriter

Return ONLY valid JSON, no markdown, no explanation.`

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb.from('x_creators').select('*').order('display_name')
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

export async function POST(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json() as { display_name: string; x_handle: string; model_id?: string }
  const { data, error } = await sb.from('x_creators').insert(body).select().single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}

// PATCH with action=refresh_voice scrapes tweets and generates voice profile
export async function PATCH(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json() as { id: string; action?: string; display_name?: string; x_handle?: string; model_id?: string }

  if (body.action === 'refresh_voice') {
    const { data: creator } = await sb.from('x_creators').select('*').eq('id', body.id).single()
    if (!creator) return Response.json({ error: 'Creator not found' }, { status: 404 })

    if (!process.env.ANTHROPIC_API_KEY) {
      return Response.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
    }

    // Scrape last 20 tweets
    let tweets: string[] = []
    try {
      const scraped = await scrapeNitter(creator.x_handle, 20)
      tweets = scraped.map(t => t.tweet_text).filter(Boolean)
    } catch (e) {
      return Response.json({ error: `Scrape failed: ${e instanceof Error ? e.message : String(e)}` }, { status: 500 })
    }

    if (tweets.length === 0) {
      return Response.json({ error: 'No tweets scraped — check NITTER_INSTANCE_URL and handle' }, { status: 500 })
    }

    const tweetsText = tweets.map((t, i) => `${i + 1}. ${t}`).join('\n')

    const aiRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1500,
        messages: [{ role: 'user', content: `${VOICE_PROMPT}\n\nTweets:\n${tweetsText}` }],
      }),
    })

    const aiData = await aiRes.json()
    const raw = aiData.content?.[0]?.text ?? ''
    let voiceProfile: unknown
    try {
      voiceProfile = JSON.parse(raw.replace(/^```json\n?/, '').replace(/\n?```$/, ''))
    } catch {
      return Response.json({ error: 'AI returned invalid JSON', raw }, { status: 500 })
    }

    const { data, error } = await sb
      .from('x_creators')
      .update({ voice_profile: voiceProfile, voice_last_updated: new Date().toISOString() })
      .eq('id', body.id)
      .select()
      .single()
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json(data)
  }

  // Plain field update
  const { id, action: _, ...updates } = body
  const { data, error } = await sb.from('x_creators').update(updates).eq('id', id).select().single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}
