import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

const INTENTS: Record<string, string> = {
  'stop-scroll': 'Hook in the first line. Create a gap or tension that makes someone pause. Provocative or unexpected. Never explicitly asks for engagement.',
  'push-to-bio': 'Soft CTA directing followers to the link in bio. No direct link in the tweet. Natural, not salesy. Short. Maximum 2 lines.',
  'implicit-engagement': 'Create the conditions for replies without asking for them directly. A statement that invites an opinion or reaction. Never use phrases like "comment below", "tell me", "what do you think" or any direct call to action.',
  'parasocial': 'Make the creator feel real and present. A thought, a moment, something relatable or warm. Builds the fan connection. Up to 4 lines.',
  'tease': 'Create anticipation for upcoming content without revealing it. Vague but specific enough to feel genuine. Maximum 2 lines.',
}

const RULES = `Caption rules:
- Match the creator's voice profile exactly — vocabulary, tone, sentence length
- Lowercase unless the creator's style uses capitals
- No hashtags
- No direct links
- Never explicitly ask for likes, replies, follows or any action`

export async function GET(req: Request) {
  const sb = getSupabase()
  const { searchParams } = new URL(req.url)
  const creatorId = searchParams.get('creator_id')
  if (!creatorId) return Response.json([], { status: 200 })

  const { data, error } = await sb
    .from('x_captions_log')
    .select('*')
    .eq('creator_id', creatorId)
    .order('created_at', { ascending: false })
    .limit(10)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

export async function POST(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json() as {
    creator_id: string
    intent: string
    visual_context?: string
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
  }

  const { data: creator } = await sb.from('x_creators').select('*').eq('id', body.creator_id).single()
  if (!creator) return Response.json({ error: 'Creator not found' }, { status: 404 })
  if (!creator.voice_profile) return Response.json({ error: 'No voice profile — refresh it first' }, { status: 400 })

  const intentDesc = INTENTS[body.intent] ?? body.intent

  const prompt = `You are writing tweets for ${creator.display_name} (@${creator.x_handle}).

Voice profile:
${JSON.stringify(creator.voice_profile, null, 2)}

Intent: ${body.intent.replace(/-/g, ' ')}
Intent description: ${intentDesc}

${body.visual_context ? `Visual context: ${body.visual_context}` : ''}

${RULES}

Generate exactly 3 distinct caption options for this intent. Return a JSON array of 3 strings — no explanation, no markdown, just the JSON array.`

  const aiRes = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }],
    }),
  })

  const aiData = await aiRes.json()
  const raw = aiData.content?.[0]?.text ?? '[]'
  let captions: string[]
  try {
    captions = JSON.parse(raw.replace(/^```json\n?/, '').replace(/\n?```$/, ''))
    if (!Array.isArray(captions) || captions.length === 0) throw new Error('not an array')
  } catch {
    return Response.json({ error: 'AI returned invalid JSON', raw }, { status: 500 })
  }

  // Log the generation
  const { data: logged } = await sb
    .from('x_captions_log')
    .insert({
      creator_id: body.creator_id,
      intent: body.intent,
      visual_context: body.visual_context ?? null,
      generated_captions: captions,
    })
    .select()
    .single()

  return Response.json({ captions, log_id: logged?.id })
}

// Mark a caption as selected
export async function PATCH(req: NextRequest) {
  const sb = getSupabase()
  const body = await req.json() as { log_id: string; selected_caption: string }
  const { error } = await sb
    .from('x_captions_log')
    .update({ selected_caption: body.selected_caption })
    .eq('id', body.log_id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
