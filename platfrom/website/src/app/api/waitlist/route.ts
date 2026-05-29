import { NextResponse } from 'next/server'
import { promises as fs } from 'node:fs'
import path from 'node:path'

/**
 * Waitlist BFF — appends each submission to a local JSON file. Stub
 * for the launch; swap for a real provider (Mailchimp / Loops /
 * Resend Audiences / Buttondown) when ready by replacing the inside
 * of `appendEntry`.
 *
 * The file lives at the repo root (one level up from the Next.js
 * project) so it survives `next build` and isn't checked in.
 */

const STORE_PATH = path.join(process.cwd(), '.waitlist.json')

interface Entry {
  email: string
  prompt: string
  source: string
  createdAt: string
  userAgent: string | null
}

export async function POST(req: Request) {
  let body: { email?: string; prompt?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const email = (body.email ?? '').trim().toLowerCase()
  const prompt = (body.prompt ?? '').trim()

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
  }

  const entry: Entry = {
    email,
    prompt,
    source: 'buildlish.com',
    createdAt: new Date().toISOString(),
    userAgent: req.headers.get('user-agent'),
  }

  try {
    await appendEntry(entry)
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

async function appendEntry(entry: Entry): Promise<void> {
  let entries: Entry[] = []
  try {
    const buf = await fs.readFile(STORE_PATH, 'utf8')
    entries = JSON.parse(buf) as Entry[]
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
  }

  // Treat duplicate emails as success — friendlier than telling the
  // user "already on the list" since they can't remember.
  const existing = entries.find((e) => e.email === entry.email)
  if (!existing) entries.push(entry)

  await fs.writeFile(STORE_PATH, JSON.stringify(entries, null, 2), 'utf8')
}
