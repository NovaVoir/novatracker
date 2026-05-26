import { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { model_name, platform, lacking_areas, focus_text } = body

  if (!model_name) return Response.json({ error: 'model_name required' }, { status: 400 })

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({
      message: `Hey ${model_name}! 💕 Just sending over this week's content list:\n\n• Content as discussed\n\nPlease have everything ready by Sunday if you can. Message me if you need anything 😊\n\nDanelle x`
    })
  }

  const platformName = platform === 'fansly' ? 'Fansly' : 'OnlyFans'
  const areasText = (lacking_areas as string[])?.join(', ') || 'general content'

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 600,
      messages: [{
        role: 'user',
        content: `You are Danelle, a content manager at a female-run adult content agency. Write a short WhatsApp-style message to your model ${model_name} with their content list for this week on their ${platformName} page.

Areas she needs to focus on: ${areasText}
Specific notes: ${focus_text || 'none'}

Match this exact style and tone — casual, warm, direct, friendly. Here are real examples of your messages:

---
Hey! 💕 Just sharing this week's content list:

• full nude pictures 30 pics
• 2 toy riding videos 4-5mins long each

If you can, please have everything ready by Sunday or earlier so we can keep things on track.

Message me if you need anything or want help with ideas 😊
---
Hello! Just sending this week's content list over 💕

• 1 pussy play video - 5mins+
• 1 slow strip video with dancing - 5mins+
• 1 dildo riding video - 5mins+
• full nude pictures - 30 pictures
---
Hi! 😊 Just sending over your content list/tasks for this week.

• FULL NUDE pics 30 pcs
• 15 quick flash videos
• 1 script wearing your best outfit
---

Now write a message for ${model_name}. Be specific with quantities and durations based on the areas and notes above. Use bullet points for the content items. Include a friendly closing asking her to have it ready by Sunday. Sign off warmly as Danelle. No markdown, no asterisks — plain text with emojis only. Keep it concise, under 120 words.`
      }]
    })
  })

  if (!response.ok) {
    const err = await response.text()
    return Response.json({ error: `Anthropic API error: ${err}` }, { status: 500 })
  }

  const data = await response.json()
  return Response.json({ message: data.content[0].text })
}
