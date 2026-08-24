import { NextRequest, NextResponse } from 'next/server'
import { verifyToken, COOKIE_NAME } from '@/lib/auth'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow public routes and API auth endpoints through without a session check
  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/staff-portal') ||
    pathname.startsWith('/api/staff-portal')
  ) {
    return NextResponse.next()
  }

  // For API routes, return 401 JSON rather than redirecting to the login page
  const isApiRoute = pathname.startsWith('/api/')

  const token = request.cookies.get(COOKIE_NAME)?.value

  if (!token) {
    if (isApiRoute) return Response.json({ error: 'Unauthorized' }, { status: 401 })
    return NextResponse.redirect(new URL('/login', request.url))
  }

  const payload = await verifyToken(token)
  if (!payload) {
    if (isApiRoute) return Response.json({ error: 'Session expired' }, { status: 401 })
    const response = NextResponse.redirect(new URL('/login', request.url))
    response.cookies.delete(COOKIE_NAME)
    return response
  }

  // Marketing role: account tracking page + its supporting API routes only
  if (payload.role === 'marketing') {
    const allowed =
      pathname.startsWith('/dashboard/marketing-hub/account-tracking') ||
      pathname.startsWith('/api/ig-accounts') ||
      pathname.startsWith('/api/marketing-staff') ||
      pathname.startsWith('/api/marketing-clock')
    if (!allowed) {
      if (isApiRoute) return Response.json({ error: 'Unauthorized' }, { status: 403 })
      return NextResponse.redirect(new URL('/dashboard/marketing-hub/account-tracking', request.url))
    }
  }

  // Manager role: specific pages only
  if (payload.role === 'manager') {
    const allowed =
      pathname.startsWith('/dashboard/chatter-resources') ||
      pathname.startsWith('/dashboard/staff-pay') ||
      pathname.startsWith('/dashboard/staff-profitability') ||
      pathname.startsWith('/dashboard/fansly-onboarding') ||
      pathname.startsWith('/dashboard/fansly-launch-hub') ||
      isApiRoute
    if (!allowed) {
      return NextResponse.redirect(new URL('/dashboard/staff-pay', request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|public).*)'],
}
