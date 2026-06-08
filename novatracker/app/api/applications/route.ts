import { getSupabase } from '@/lib/supabase'

// GET /api/applications — returns all model_applications, newest first
export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb
    .from('model_applications')
    .select('*')
    .order('submitted_at', { ascending: false })

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ applications: data ?? [] })
}
