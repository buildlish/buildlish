/**
 * Runtime secrets client for the website's Next.js process.
 *
 * The Next.js app and the ERP API run in separate processes, so this client
 * cannot import @buildlish/module-secrets directly — it talks to the ERP's
 * `/api/secrets/resolve` HTTP endpoint instead, with a small in-process TTL
 * cache to keep request overhead down.
 *
 * Authentication uses the `WEBSITE_RUNTIME_TOKEN` env var (a long-lived
 * service token issued for the website module). The ERP recognizes it via
 * the `x-buildlish-system` header.
 *
 * Usage:
 *
 *   import { getSecret } from '@/lib/secrets-client'
 *   const revalidateSecret = await getSecret('website.revalidate.secret', {
 *     fallbackEnv: 'REVALIDATE_SECRET',
 *   })
 */

const ERP_API_URL = process.env.ERP_API_URL || 'http://localhost:3000'
const RUNTIME_TOKEN = process.env.WEBSITE_RUNTIME_TOKEN || ''
const DEFAULT_TTL_MS = 60_000

interface CacheEntry {
  value: string | null
  fetchedAt: number
}

const cache = new Map<string, CacheEntry>()

export interface GetSecretOptions {
  fallbackEnv?: string
  environment?: string
  companyId?: string
  userId?: string
  projectId?: string
  ttlMs?: number
  /** Disable cache for this call. */
  noCache?: boolean
}

/**
 * Resolve a secret value from the central SecretsService over HTTP.
 *
 * Resolution order:
 *   1. In-process cache (within `ttlMs`)
 *   2. POST /api/secrets/resolve on the ERP
 *   3. process.env[fallbackEnv]
 *   4. null
 *
 * Returns null when the secret is not configured anywhere — callers should
 * handle this explicitly rather than throwing.
 */
export async function getSecret(code: string, opts: GetSecretOptions = {}): Promise<string | null> {
  if (!code) return null
  const ttl = opts.ttlMs ?? DEFAULT_TTL_MS
  const cacheKey = `${code}|${opts.environment ?? '_'}|${opts.companyId ?? '_'}|${opts.userId ?? '_'}|${opts.projectId ?? '_'}`

  if (!opts.noCache) {
    const cached = cache.get(cacheKey)
    if (cached && Date.now() - cached.fetchedAt < ttl) return cached.value
  }

  // Try the ERP first
  try {
    const res = await fetch(`${ERP_API_URL}/api/secrets/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-module-code': 'website',
        ...(RUNTIME_TOKEN ? { 'x-buildlish-system': '1', authorization: `Bearer ${RUNTIME_TOKEN}` } : {}),
      },
      body: JSON.stringify({
        code,
        environment: opts.environment,
        fallbackEnv: opts.fallbackEnv,
        companyId: opts.companyId,
        userId: opts.userId,
        projectId: opts.projectId,
      }),
      cache: 'no-store',
    })
    if (res.ok) {
      const json: any = await res.json().catch(() => null)
      if (json?.success && json.data?.found && typeof json.data.value === 'string') {
        cache.set(cacheKey, { value: json.data.value, fetchedAt: Date.now() })
        return json.data.value
      }
    }
  } catch {
    /* fall through to env */
  }

  if (opts.fallbackEnv) {
    const v = process.env[opts.fallbackEnv]
    if (typeof v === 'string' && v.length > 0) {
      cache.set(cacheKey, { value: v, fetchedAt: Date.now() })
      return v
    }
  }

  cache.set(cacheKey, { value: null, fetchedAt: Date.now() })
  return null
}

export function invalidateSecret(code?: string): void {
  if (!code) return cache.clear()
  for (const k of Array.from(cache.keys())) {
    if (k.startsWith(`${code}|`)) cache.delete(k)
  }
}
