import { COOKIE_NAME } from '@/lib/auth'

export async function POST() {
  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: {
      'Set-Cookie': `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
      'Content-Type': 'application/json',
    },
  })
}
