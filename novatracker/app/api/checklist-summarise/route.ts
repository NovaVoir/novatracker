import { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { message, model_name } = body

  if (!message) return Response.json({ error: 'message required' }, { status: 400 })

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({
      checklist: '• Record content as discussed\n• Upload to agreed folders\n• Check in when done'
    })
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 400,
      messages: [{
        role: 'user',
        content: `Extract a concise, actionable checklist from the following content brief message sent to model ${model_name || 'the model'}.

Return ONLY a bullet-point list using • as the bullet character. Each item should be a short, clear action. No intro text, no headers, no markdown, just the bullet points. Maximum 8 items.

Message:
${message}`
      }]
    })
  })

  if (!response.ok) {
    const err = await response.text()
    return Response.json({ error: `Anthropic API error: ${err}` }, { status: 500 })
  }

  const data = await response.json()
  return Response.json({ checklist: data.content[0].text })
}
