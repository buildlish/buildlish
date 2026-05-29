import { cookies } from 'next/headers'
import { getSession, type StubUser, type StubWorkspace } from './stub-store'

export const SESSION_COOKIE = 'buildlish_session'

export async function readSession(): Promise<{ user: StubUser; workspace: StubWorkspace } | null> {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (!token) return null
  const session = await getSession(token)
  return session ?? null
}
