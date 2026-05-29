import { NextResponse } from 'next/server'
import { signup } from '@/lib/stub-store'
import { SESSION_COOKIE } from '@/lib/session'

/**
 * Signup BFF — creates a stub User + Workspace, sets a session cookie,
 * and redirects into the console. Replace `signup(...)` with a
 * PlatformClient call once the platform API is live.
 */
export async function POST(req: Request) {
  const form = await req.formData()
  const workspaceName = String(form.get('workspaceName') ?? '').trim()
  const workspaceSlug = String(form.get('workspaceSlug') ?? '').trim().toLowerCase()
  const email         = String(form.get('email') ?? '').trim().toLowerCase()
  const password      = String(form.get('password') ?? '')

  if (!workspaceName || !workspaceSlug || !email || !password) {
    return NextResponse.json({ error: 'All fields are required.' }, { status: 400 })
  }
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(workspaceSlug)) {
    return NextResponse.json({ error: 'Slug must be lowercase letters, digits, or hyphens.' }, { status: 400 })
  }
  if (password.length < 10) {
    return NextResponse.json({ error: 'Password must be at least 10 characters.' }, { status: 400 })
  }

  let session
  try {
    ({ session } = await signup({ email, password, workspaceName, workspaceSlug }))
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 409 })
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
