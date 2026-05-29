import { revalidatePath } from 'next/cache'
import { NextRequest, NextResponse } from 'next/server'
import { getSecret } from '@/lib/secrets-client'

export async function POST(request: NextRequest) {
  const provided = request.headers.get('x-revalidate-secret')

  // Resolve from the central SecretsService vault, falling back to env.
  const expected = await getSecret('website.revalidate.secret', {
    fallbackEnv: 'REVALIDATE_SECRET',
  })

  if (!expected || provided !== expected) {
    return NextResponse.json({ error: 'Invalid secret' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { slug } = body

    if (slug) {
      revalidatePath(`/${slug}`)
    }

    revalidatePath('/')

    return NextResponse.json({ revalidated: true, slug })
  } catch {
    return NextResponse.json({ error: 'Failed to revalidate' }, { status: 500 })
  }
}
