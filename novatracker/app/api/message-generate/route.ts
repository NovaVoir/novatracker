import { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { model_name, platform, lacking_areas, focus_text } = body

  if (!model_name) return Response.json({ error: 'model_name required' }, { status: 400 })

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'ANTHROPIC_API_KEY is not configured on the server.' }, { status: 500 })
  }

  const platformName = (platform as string)?.startsWith('fansly') ? 'Fansly' : 'OnlyFans'
  const areas = (lacking_areas as string[]) ?? []
  const areasText = areas.length > 0 ? areas.join(', ') : 'general content'

  // Pre-pick random structural elements server-side so every call is structurally different
  const greetings = [`Hey! 💕`, `Hi love 🥰`, `Hi! 😊`, `Hello! 💕`, `Heyy! 👋`, `Hi babes 💕`, `Hey you 😊`, `Hi there! 💕`, `Hey! 😊`]
  const closings = [
    `Please have everything ready by Sunday if you can 💕`,
    `Try to get these done before Sunday if possible 😊`,
    `Aim to wrap it all up before end of the week!`,
    `Would love to have everything in before Sunday 🙏`,
    `If you can get this done by Sunday that would be amazing — message me if you need anything 💕`,
    `Get these in before Sunday if you can, no stress if you need more time just let me know 😊`,
  ]
  const signoffs = [`Danelle x`, `Danelle 💕`, `Danelle`, `– Danelle x`, `Danelle 😊`]
  const intros = [
    `Just sending over your content list for this week!`,
    `Here's your content list for the week 💕`,
    `Just dropping your weekly content list over.`,
    null, null, null, // nulls = skip intro sentence (go straight to list)
  ]
  const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

  const chosenGreeting = pick(greetings)
  const chosenIntro = pick(intros)
  const chosenClosing = pick(closings)
  const chosenSignoff = pick(signoffs)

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
      temperature: 1,
      messages: [{
        role: 'user',
        content: `You are Danelle, a content manager at a female-run adult content agency. Write a WhatsApp-style weekly content brief for your model ${model_name} (${platformName} page).

Content areas that need work this week: ${areasText}
Manager's specific notes: ${focus_text || 'none — use the areas above to invent realistic specific tasks'}

YOUR OUTPUT MUST USE THIS EXACT STRUCTURE — no deviations:

${chosenGreeting}${chosenIntro ? `\n${chosenIntro}` : ''}

[BULLET LIST OF TASKS]

${chosenClosing}

${chosenSignoff}

BULLET LIST RULES (critical — breaking these makes the message useless):
1. Each bullet uses the • symbol
2. Every bullet MUST have a specific number (e.g. 30 photos, 2 videos) AND a clear description of what to create
3. NEVER write "content as discussed", "photos as needed", "videos", or anything vague — always name the type and quantity
4. If the manager's notes contain specific tasks/quantities, extract them as bullets exactly as written
5. If notes are vague, create 3–5 specific realistic tasks that cover the flagged areas (${areasText}) — typical quantities: photos 20–40, videos 1–3 at 4-6 mins each, flash clips 10–20
6. Do NOT add commentary or explanation inside the bullet — just the task

Plain text only. No markdown. No asterisks. Under 130 words total.`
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
