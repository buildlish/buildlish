import { logger } from '@buildlish/core'

/**
 * LangfuseTracer — minimal, dependency-free LLM observability bridge.
 *
 * Posts traces & generations to the self-hosted Langfuse instance using
 * its public `/api/public/ingestion` batch endpoint. We deliberately
 * avoid the official `langfuse` npm package so this module has zero
 * new runtime dependencies — the ingestion API is stable and a thin
 * fetch call covers 100% of our current needs (trace + generation
 * events with optional usage/cost).
 *
 * Configuration via env:
 *   LANGFUSE_URL          default `http://langfuse:3000`
 *   LANGFUSE_PUBLIC_KEY   project public key
 *   LANGFUSE_SECRET_KEY   project secret key
 *
 * The tracer is a *best-effort* sidecar — if Langfuse is unreachable,
 * the LLM call still succeeds. Failures log once and are dropped.
 *
 * Usage from a module:
 *
 *   const trace = LangfuseTracer.startTrace({
 *     name: 'crm.summarize_lead',
 *     tenantId, userId,
 *   })
 *   await trace.generation({
 *     name: 'summarize',
 *     model: 'gpt-4o-mini',
 *     input: messages,
 *     output: result.content,
 *     usage: result.tokensUsed,
 *   })
 *   await trace.end()
 *
 * LLMProviderRegistry.complete/stream auto-instrument when a trace is
 * not provided, so most callers don't need to touch this directly.
 */

export interface TraceInit {
  name: string
  tenantId?: string | null
  userId?: string | null
  sessionId?: string | null
  metadata?: Record<string, unknown>
  tags?: string[]
}

export interface GenerationInit {
  name: string
  model: string
  input: unknown
  output?: unknown
  usage?: { input?: number; output?: number; total?: number }
  startTime?: Date
  endTime?: Date
  metadata?: Record<string, unknown>
  level?: 'DEBUG' | 'DEFAULT' | 'WARNING' | 'ERROR'
  statusMessage?: string
}

interface IngestionEvent {
  id: string
  type: string
  timestamp: string
  body: Record<string, unknown>
}

export class LangfuseTrace {
  readonly id: string
  private readonly tracer: typeof LangfuseTracer
  private ended = false

  constructor(id: string, init: TraceInit) {
    this.id = id
    this.tracer = LangfuseTracer
    void this.tracer._emit({
      id: cryptoRandomId(),
      type: 'trace-create',
      timestamp: nowIso(),
      body: {
        id,
        name: init.name,
        userId: init.userId ?? undefined,
        sessionId: init.sessionId ?? undefined,
        metadata: { tenantId: init.tenantId ?? undefined, ...(init.metadata ?? {}) },
        tags: init.tags,
        timestamp: nowIso(),
      },
    })
  }

  /** Record an LLM call inside this trace. */
  async generation(init: GenerationInit): Promise<void> {
    const start = init.startTime ?? new Date()
    const end = init.endTime ?? new Date()
    await this.tracer._emit({
      id: cryptoRandomId(),
      type: 'generation-create',
      timestamp: nowIso(),
      body: {
        id: cryptoRandomId(),
        traceId: this.id,
        name: init.name,
        model: init.model,
        input: init.input,
        output: init.output,
        usage: init.usage
          ? {
              input: init.usage.input,
              output: init.usage.output,
              total: init.usage.total,
              unit: 'TOKENS',
            }
          : undefined,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        metadata: init.metadata,
        level: init.level,
        statusMessage: init.statusMessage,
      },
    })
  }

  /** Record an arbitrary span (tool call, retrieval, custom step). */
  async span(name: string, body: Record<string, unknown> = {}): Promise<void> {
    await this.tracer._emit({
      id: cryptoRandomId(),
      type: 'span-create',
      timestamp: nowIso(),
      body: {
        id: cryptoRandomId(),
        traceId: this.id,
        name,
        startTime: nowIso(),
        endTime: nowIso(),
        ...body,
      },
    })
  }

  /** Mark the trace complete. Idempotent. */
  async end(): Promise<void> {
    if (this.ended) return
    this.ended = true
    // Trace already exists; nothing required to close. The end() hook
    // exists so we can later add latency calc or final-output capture
    // without changing call sites.
  }
}

export class LangfuseTracer {
  private static config = {
    url: process.env.LANGFUSE_URL || 'http://langfuse:3000',
    publicKey: process.env.LANGFUSE_PUBLIC_KEY || '',
    secretKey: process.env.LANGFUSE_SECRET_KEY || '',
  }
  private static disabledLogged = false
  private static failureLogged = false

  /**
   * Begin a trace. The returned object is the handle other modules
   * pass through their call stack to attach generations & spans.
   */
  static startTrace(init: TraceInit): LangfuseTrace {
    return new LangfuseTrace(cryptoRandomId(), init)
  }

  /** Convenience: trace one completion and end it. */
  static async traceCompletion(
    init: Omit<TraceInit, 'name'> & { name: string },
    gen: GenerationInit,
  ): Promise<void> {
    const trace = this.startTrace(init)
    await trace.generation(gen)
    await trace.end()
  }

  /** Whether the tracer has been configured (env vars present). */
  static isEnabled(): boolean {
    return Boolean(this.config.publicKey && this.config.secretKey)
  }

  /** Override at runtime (tests, multi-region setups). */
  static configure(opts: Partial<typeof LangfuseTracer.config>): void {
    this.config = { ...this.config, ...opts }
    this.disabledLogged = false
    this.failureLogged = false
  }

  /** Internal: fire one event to the batch ingestion endpoint. */
  static async _emit(event: IngestionEvent): Promise<void> {
    if (!this.isEnabled()) {
      if (!this.disabledLogged) {
        this.disabledLogged = true
        logger.info('[langfuse] tracer not configured (LANGFUSE_PUBLIC_KEY missing) — skipping traces')
      }
      return
    }
    try {
      const res = await fetch(`${this.config.url.replace(/\/$/, '')}/api/public/ingestion`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization:
            'Basic ' +
            Buffer.from(`${this.config.publicKey}:${this.config.secretKey}`).toString('base64'),
        },
        body: JSON.stringify({ batch: [event] }),
      })
      if (!res.ok && !this.failureLogged) {
        this.failureLogged = true
        const txt = await res.text().catch(() => '')
        logger.warn(`[langfuse] ingestion responded ${res.status}: ${txt.slice(0, 200)}`)
      }
    } catch (err) {
      if (!this.failureLogged) {
        this.failureLogged = true
        logger.warn('[langfuse] ingestion failed (subsequent failures suppressed)', err as Error)
      }
    }
  }
}

function cryptoRandomId(): string {
  // 16 bytes hex — collision risk negligible for trace/observation ids
  const bytes = new Uint8Array(16)
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += (bytes[i] as number).toString(16).padStart(2, '0')
  return s
}

function nowIso(): string {
  return new Date().toISOString()
}
