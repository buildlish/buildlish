import { NextResponse } from 'next/server'
import { destroySession } from '@/lib/stub-store'
import { SESSION_COOKIE } from '@/lib/session'

export async function POST(req: Request) {
  const token = req.headers.get('cookie')?.split(';').map((p) => p.trim()).find((p) => p.startsWith(`${SESSION_COOKIE}=`))?.split('=')[1]
  if (token) await destroySession(token)

  const res = NextResponse.redirect(new URL('/login', req.url), { status: 303 })
  res.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 })
  return res
}
