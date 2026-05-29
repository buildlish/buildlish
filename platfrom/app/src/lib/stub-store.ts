/**
 * STUB persistence — a JSON file under .stub-store.json in the app dir.
 *
 * Stands in for the real platform API while modules/platform isn't yet
 * mounted behind a running orchestrator. Same shape on the way out:
 * `findUserByEmail`, `createSession` — drop-in replaceable with a
 * PlatformClient call once the API is live.
 *
 * Do not use in production. Gitignored.
 */
import { promises as fs } from 'node:fs'
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import path from 'node:path'

const STORE_PATH = path.join(process.cwd(), '.stub-store.json')

export interface StubUser {
  id: string
  email: string
  passwordHash: string   // scrypt:salt:hash
  createdAt: string
}

export interface StubWorkspace {
  id: string
  slug: string
  name: string
  ownerUserId: string
  plan: 'free'
  createdAt: string
}

export interface StubSession {
  token: string
  userId: string
  workspaceId: string
  createdAt: string
}

interface StoreShape {
  users: StubUser[]
  workspaces: StubWorkspace[]
  sessions: StubSession[]
}

const EMPTY: StoreShape = { users: [], workspaces: [], sessions: [] }

async function load(): Promise<StoreShape> {
  try {
    const buf = await fs.readFile(STORE_PATH, 'utf8')
    return JSON.parse(buf) as StoreShape
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return structuredClone(EMPTY)
    throw err
  }
}

async function save(store: StoreShape): Promise<void> {
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), 'utf8')
}

function uuid(): string {
  return randomBytes(16).toString('hex').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5')
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `scrypt:${salt}:${hash}`
}

function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split(':')
  if (scheme !== 'scrypt' || !salt || !hash) return false
  const candidate = scryptSync(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  if (candidate.length !== expected.length) return false
  return timingSafeEqual(candidate, expected)
}

export async function findUserByEmail(email: string): Promise<StubUser | undefined> {
  const store = await load()
  return store.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
}

export async function findWorkspaceBySlug(slug: string): Promise<StubWorkspace | undefined> {
  const store = await load()
  return store.workspaces.find((w) => w.slug === slug)
}

export async function getWorkspaceById(id: string): Promise<StubWorkspace | undefined> {
  const store = await load()
  return store.workspaces.find((w) => w.id === id)
}

export interface SignupInput {
  email: string
  password: string
  workspaceName: string
  workspaceSlug: string
}

export async function signup(input: SignupInput): Promise<{ user: StubUser; workspace: StubWorkspace; session: StubSession }> {
  const store = await load()

  if (store.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
    throw new Error('A user with that email already exists.')
  }
  if (store.workspaces.some((w) => w.slug === input.workspaceSlug)) {
    throw new Error('That workspace slug is taken.')
  }

  const user: StubUser = {
    id: uuid(),
    email: input.email,
    passwordHash: hashPassword(input.password),
    createdAt: new Date().toISOString(),
  }
  const workspace: StubWorkspace = {
    id: uuid(),
    slug: input.workspaceSlug,
    name: input.workspaceName,
    ownerUserId: user.id,
    plan: 'free',
    createdAt: new Date().toISOString(),
  }
  const session: StubSession = {
    token: randomBytes(32).toString('hex'),
    userId: user.id,
    workspaceId: workspace.id,
    createdAt: new Date().toISOString(),
  }

  store.users.push(user)
  store.workspaces.push(workspace)
  store.sessions.push(session)
  await save(store)

  return { user, workspace, session }
}

export async function login(email: string, password: string): Promise<{ user: StubUser; workspace: StubWorkspace; session: StubSession }> {
  const store = await load()
  const user = store.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new Error('Invalid email or password.')
  }
  const workspace = store.workspaces.find((w) => w.ownerUserId === user.id)
  if (!workspace) throw new Error('User has no workspace.')

  const session: StubSession = {
    token: randomBytes(32).toString('hex'),
    userId: user.id,
    workspaceId: workspace.id,
    createdAt: new Date().toISOString(),
  }
  store.sessions.push(session)
  await save(store)

  return { user, workspace, session }
}

export async function getSession(token: string): Promise<{ user: StubUser; workspace: StubWorkspace } | undefined> {
  const store = await load()
  const session = store.sessions.find((s) => s.token === token)
  if (!session) return undefined
  const user = store.users.find((u) => u.id === session.userId)
  const workspace = store.workspaces.find((w) => w.id === session.workspaceId)
  if (!user || !workspace) return undefined
  return { user, workspace }
}

export async function destroySession(token: string): Promise<void> {
  const store = await load()
  store.sessions = store.sessions.filter((s) => s.token !== token)
  await save(store)
}

export function fingerprintToken(token: string): string {
  return createHash('sha256').update(token).digest('hex').slice(0, 12)
}
