import { NextResponse } from 'next/server'
import { login } from '@/lib/stub-store'
import { SESSION_COOKIE } from '@/lib/session'

/**
 * Login BFF — verifies against the local stub store, mints a session,
 * and redirects to the console. Swap for a PlatformClient call when
 * the platform API is live.
 */
export async function POST(req: Request) {
  const form = await req.formData()
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')

  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 })
  }

  let session
  try {
    ({ session } = await login(email, password))
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 401 })
  }

  const url = new URL('/dashboard', req.url)
  const res = NextResponse.redirect(url, { status: 303 })
  res.cookies.set(SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 30,
  })
  return res
}
