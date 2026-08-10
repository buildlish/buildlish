/**
 * Embedder — thin shim over whatever the ai module surfaces. We don't
 * hard-import the AI module because:
 *
 *   • The search module's value proposition is keyword + semantic
 *     hybrid. Keyword works on its own. Semantic should degrade
 *     gracefully when no embedding provider is configured rather
 *     than failing the whole module load.
 *   • Different deployments swap providers (OpenAI / Anthropic /
 *     Ollama / Voyage). We discover at call time so a runtime swap
 *     doesn't require a search-module restart.
 *   • Decouples search-module install from ai-module install — useful
 *     for slimmed-down deployments that only need keyword search.
 *
 * Lookup chain at call time:
 *   1. globalThis.__buildlishEmbedder — explicit override (tests,
 *      future ConfigService hook)
 *   2. @buildlish/module-ai's `EmbeddingService.embed(text)` if
 *      installed and exports it
 *   3. null → semantic indexing skipped, hybrid mode falls back to
 *      pure keyword
 *
 * Returned vectors are number[] of length EMBEDDING_DIMS. The module
 * init validates dimensionality against the pgvector column width on
 * first use and warns loudly if they don't match.
 */
import { logger } from '@buildlish/core'

export const EMBEDDING_DIMS = 1536  // matches OpenAI text-embedding-3-small + Voyage 1.5

type EmbedFn = (text: string) => Promise<number[] | null>

let cachedEmbedder: EmbedFn | null | undefined = undefined

async function resolveEmbedder(): Promise<EmbedFn | null> {
  // 1. Explicit override — set by tests or by a config-driven boot path.
  const override = (globalThis as any).__buildlishEmbedder as EmbedFn | undefined
  if (typeof override === 'function') return override

  // 2. AI module — optional dep. Soft-fail on any import error.
  try {
    const ai: any = await import('@buildlish/module-ai').catch(() => null)
    if (!ai) return null
    const svc = ai.EmbeddingService || ai.default?.EmbeddingService
    if (svc?.embed) return (text: string) => svc.embed(text)
    if (ai.embed) return (text: string) => ai.embed(text)
    return null
  } catch {
    return null
  }
}

export async function embed(text: string): Promise<number[] | null> {
  if (cachedEmbedder === undefined) {
    cachedEmbedder = await resolveEmbedder()
    if (cachedEmbedder) logger.info('[search.embedder] resolved provider via @buildlish/module-ai')
    else logger.info('[search.embedder] no provider — semantic search disabled (keyword still works)')
  }
  if (!cachedEmbedder) return null

  const clean = (text || '').trim().slice(0, 8000)
  if (!clean) return null

  try {
    const vec = await cachedEmbedder(clean)
    if (!Array.isArray(vec) || vec.length !== EMBEDDING_DIMS) {
      logger.warn(`[search.embedder] vector dim mismatch (got ${vec?.length}, expected ${EMBEDDING_DIMS})`)
      return null
    }
    return vec
  } catch (err: any) {
    logger.warn(`[search.embedder] embed failed: ${err?.message || err}`)
    return null
  }
}

/** Force-reset the cached embedder. Used by tests + after config reload. */
export function resetEmbedderCache(): void {
  cachedEmbedder = undefined
}
