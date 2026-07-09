import { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { model_name, platform, gaps, sufficient } = body

  if (!model_name) return Response.json({ error: 'model_name is required' }, { status: 400 })

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({
      brief: 'ANTHROPIC_API_KEY not configured. Add it to .env.local to enable brief generation.'
    })
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY ?? '',
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      messages: [{
        role: 'user',
        content: `You are a content coordinator for an adult content management agency. Generate a specific, numbered weekly content list for model ${model_name} on ${platform ?? 'OnlyFans'}.

Sufficient content already available: ${sufficient?.join(', ') || 'none specified'}

Content gaps to fill this week:
${Object.entries(gaps ?? {}).map(([k, v]) => `- ${k}: ${v}`).join('\n')}

For each gap, list specific content items to record or prepare — include estimated count, duration/format, and brief direction notes. Make it practical and copy-paste ready to send to the model.`
      }]
    })
  })

  if (!response.ok) {
    const err = await response.text()
    return Response.json({ error: `Anthropic API error: ${err}` }, { status: 500 })
  }

  const data = await response.json()
  return Response.json({ brief: data.content[0].text })
}
