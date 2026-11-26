import { NextRequest } from 'next/server'
import { signToken, COOKIE_NAME } from '@/lib/auth'

export async function POST(request: NextRequest) {
  const { username, password } = await request.json()

  const USERS = [
    { username: 'hamish',  password: 'novatracker2024', role: 'admin' },
    { username: 'Archie',  password: 'novavoir2024',    role: 'admin' },
    { username: 'Danelle', password: 'danelle2024',     role: 'admin' },
    { username: 'Bev',     password: 'bev2024',         role: 'promotions' },
    { username: 'Neil',    password: 'neil2024',        role: 'swaps' },
    { username: 'Andrea',  password: 'andrea2024',      role: 'manager' },
    { username: 'Colleen', password: 'colleen2024',     role: 'marketing' },
  ]

  // Both username and password are case-insensitive
  const user = USERS.find(
    u => u.username.toLowerCase() === username.toLowerCase() &&
         u.password.toLowerCase() === password.toLowerCase()
  )
  if (!user) {
    return Response.json({ error: 'Invalid credentials' }, { status: 401 })
  }

  const token = await signToken({ username: user.username, role: user.role })

  const response = Response.json({ success: true })
  const headers = new Headers(response.headers)
  headers.set(
    'Set-Cookie',
    `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}`
  )

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers,
  })
}
