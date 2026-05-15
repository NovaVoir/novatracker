import { NextRequest } from 'next/server'
import { signToken, COOKIE_NAME } from '@/lib/auth'

export async function POST(request: NextRequest) {
  const { username, password } = await request.json()

  if (username !== 'hamish' || password !== 'novatracker2024') {
    return Response.json({ error: 'Invalid credentials' }, { status: 401 })
  }

  const token = await signToken({ username, role: 'admin' })

  const response = Response.json({ success: true })
  const headers = new Headers(response.headers)
  headers.set(
    'Set-Cookie',
    `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}`
  )

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers,
  })
}
