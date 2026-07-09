import { getCreators } from '@/lib/infloww'
import { MODEL_NAMES } from '@/lib/models.config'

export const runtime = 'nodejs'

function suggestModel(creatorName: string): string | null {
  const lower = creatorName.toLowerCase()
  for (const model of MODEL_NAMES) {
    if (lower.includes(model.toLowerCase())) return model
  }
  return null
}

export async function GET() {
  try {
    const creators = await getCreators()
    const withSuggestions = creators.map(c => ({
      ...c,
      suggestedModel: suggestModel(c.name) ?? suggestModel(c.userName) ?? suggestModel(c.nickName),
    }))
    return Response.json({ creators: withSuggestions })
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 })
  }
}
