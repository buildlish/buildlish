import { logger } from '../logger'
import { cache } from '../cache/redis'
import { ServiceRegistry } from './ServiceRegistry'
import { randomUUID } from 'crypto'
import { withSpan } from '../observability'

/**
 * Saga — distributed transactions with compensation.
 *
 * A saga is an ordered sequence of steps. Each step is either:
 *   • A **local** call to a registered ModelRegistry model
 *   • A **remote** call to a registered service (via ServiceRegistry)
 *   • An **arbitrary** function (escape hatch)
 *
 * Execution:
 *   1. Steps run sequentially. The output of each step is fed forward.
 *   2. If a step fails, every previously-completed step's `compensate`
 *      is executed in reverse order. Compensations are best-effort —
 *      failures are logged but don't abort the rollback chain.
 *   3. State is persisted to Redis between steps (best-effort) so a
 *      crashed saga can be inspected and resumed manually.
 *   4. Retries: each step retries up to `maxRetries` with exponential
 *      backoff before triggering compensation.
 *
 * The implementation deliberately uses the existing infrastructure —
 * ServiceRegistry for routing, the same fetch-with-internal-secret
 * pattern as gatewayProxy. No new transport, no new auth.
 *
 * Example:
 *   const result = await Saga.run({
 *     name: 'create-sales-order',
 *     steps: [
 *       {
 *         name: 'reserve-stock',
 *         forward: { kind: 'remote', service: 'inventory',
 *                    method: 'POST', path: '/api/v1/stock_reservations',
 *                    input: ({ orderId }) => ({ orderId, qty: 3 }) },
 *         compensate: { kind: 'remote', service: 'inventory',
 *                       method: 'DELETE',
 *                       path: (out) => `/api/v1/stock_reservations/${out.id}` },
 *       },
 *       {
 *         name: 'create-invoice',
 *         forward: { kind: 'local', model: 'invoices', op: 'create',
 *                    input: ({ orderId, total }) => ({ orderId, amount: total }) },
 *         compensate: { kind: 'local', model: 'invoices', op: 'delete',
 *                       idFrom: (out) => out.id },
 *       },
 *     ],
 *   }, { orderId: 'ord-123', total: 500 })
 *
 *   // result.success === true if all steps committed
 *   // result.compensated === [...] if rolled back; result.error has details
 */

// ─── Types ──────────────────────────────────────────────────

export interface SagaContext {
  /** Original input to the saga */
  input: Record<string, any>
  /** Output of each completed step keyed by step name */
  results: Record<string, any>
  /** Saga instance id (uuid) */
  sagaId: string
  /** Distributed trace id (X-Request-Id) */
  traceId: string
}

/** A function that transforms saga context into the step's input payload */
export type StepInputFn = (ctx: Record<string, any>) => any

/** Local step — calls a method on a model registered in this process */
export interface LocalStepOp {
  kind: 'local'
  /** Table name registered in ModelRegistry */
  model: string
  /** create | update | delete | findById | a custom static method name */
  op: string
  /** Either a static value or a function of (input + previous results) */
  input?: any | StepInputFn
  /** For update/delete: how to extract the record id from previous output */
  idFrom?: (output: any) => string
}

/** Remote step — HTTP call to another Buildlish service */
export interface RemoteStepOp {
  kind: 'remote'
  /** Service code registered in ServiceRegistry (e.g. 'crm', 'inventory') */
  service: string
  /** HTTP method */
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  /** Path under the service base URL, or a function of previous output */
  path: string | ((output: any) => string)
  /** Body — either a value or a function of (input + previous results) */
  input?: any | StepInputFn
  /** Per-step timeout in ms (defaults to 30s) */
  timeoutMs?: number
}

/** Arbitrary code step — escape hatch */
export interface CustomStepOp {
  kind: 'custom'
  /** Pure async function. Receives full saga context, returns any output. */
  run: (ctx: SagaContext) => Promise<any>
}

export type StepOp = LocalStepOp | RemoteStepOp | CustomStepOp

export interface SagaStep {
  /** Unique within the saga */
  name: string
  /** Forward action — what to do */
  forward: StepOp
  /** Compensation — how to undo it (run on rollback). Optional but recommended. */
  compensate?: StepOp
  /** Retries before giving up. Default: 0 */
  maxRetries?: number
  /** Base backoff in ms for retries (doubles each time). Default: 200 */
  backoffMs?: number
}

export interface SagaDefinition {
  /** Human name (e.g. 'create-sales-order') */
  name: string
  /** Ordered steps */
  steps: SagaStep[]
  /** Optional tag for filtering in the admin UI */
  tags?: string[]
}

export interface SagaResult {
  sagaId: string
  name: string
  success: boolean
  /** Successful step outputs keyed by step name */
  results: Record<string, any>
  /** Step names whose compensations ran (in reverse execution order) */
  compensated: string[]
  /** First failure if !success */
  error?: { step: string; message: string; stack?: string }
  startedAt: string
  finishedAt: string
}

type SagaState =
  | { status: 'running'; currentStep: string; completed: string[]; results: Record<string, any> }
  | { status: 'committed'; completed: string[]; results: Record<string, any> }
  | { status: 'compensating'; failedStep: string; compensated: string[]; results: Record<string, any> }
  | { status: 'rolled_back'; failedStep: string; compensated: string[]; results: Record<string, any>; error: string }
  | { status: 'failed'; failedStep: string; error: string; results: Record<string, any> }

interface PersistedSaga {
  sagaId: string
  name: string
  traceId: string
  input: Record<string, any>
  definition: SagaDefinition
  state: SagaState
  startedAt: string
  updatedAt: string
}

// ─── Public API ─────────────────────────────────────────────

const SAGA_KEY_PREFIX = 'buildlish:saga:'
const SAGA_TTL_SECONDS = 7 * 24 * 3600 // 7 days

export class Saga {
  /**
   * Execute a saga end-to-end. Returns a SagaResult describing what
   * happened. Never throws — failures are surfaced via `success: false`.
   */
  static async run(
    definition: SagaDefinition,
    input: Record<string, any> = {},
    options: { traceId?: string; internalSecret?: string } = {},
  ): Promise<SagaResult> {
    return withSpan(`saga:${definition.name}`, async (span) => {
      span.setAttributes({
        'buildlish.saga.name': definition.name,
        'buildlish.saga.step_count': definition.steps.length,
      })
      return Saga._runUntraced(definition, input, options)
    })
  }

  private static async _runUntraced(
    definition: SagaDefinition,
    input: Record<string, any>,
    options: { traceId?: string; internalSecret?: string },
  ): Promise<SagaResult> {
    const sagaId = randomUUID()
    const traceId = options.traceId || randomUUID()
    const startedAt = new Date().toISOString()
    const internalSecret = options.internalSecret || process.env.INTERNAL_SECRET || ''

    const ctx: SagaContext = { sagaId, traceId, input, results: {} }
    const completed: string[] = []

    await persist({
      sagaId, name: definition.name, traceId, input, definition,
      state: { status: 'running', currentStep: definition.steps[0]?.name || '', completed: [], results: {} },
      startedAt, updatedAt: startedAt,
    })

    logger.info(`[saga:${definition.name}] start (sagaId=${sagaId}, trace=${traceId})`)

    for (const step of definition.steps) {
      try {
        const output = await runStepWithRetry(step, ctx, internalSecret)
        ctx.results[step.name] = output
        completed.push(step.name)

        await persist({
          sagaId, name: definition.name, traceId, input, definition,
          state: { status: 'running', currentStep: step.name, completed: [...completed], results: { ...ctx.results } },
          startedAt, updatedAt: new Date().toISOString(),
        })
      } catch (err: any) {
        logger.error(`[saga:${definition.name}] step "${step.name}" failed: ${err.message}`)

        // Compensate completed steps in reverse order
        await persist({
          sagaId, name: definition.name, traceId, input, definition,
          state: { status: 'compensating', failedStep: step.name, compensated: [], results: { ...ctx.results } },
          startedAt, updatedAt: new Date().toISOString(),
        })

        const compensated = await runCompensations(definition.steps, completed, ctx, internalSecret)

        await persist({
          sagaId, name: definition.name, traceId, input, definition,
          state: { status: 'rolled_back', failedStep: step.name, compensated, results: { ...ctx.results }, error: err.message },
          startedAt, updatedAt: new Date().toISOString(),
        })

        return {
          sagaId, name: definition.name,
          success: false,
          results: ctx.results,
          compensated,
          error: { step: step.name, message: err.message, stack: err.stack },
          startedAt, finishedAt: new Date().toISOString(),
        }
      }
    }

    const finishedAt = new Date().toISOString()
    await persist({
      sagaId, name: definition.name, traceId, input, definition,
      state: { status: 'committed', completed, results: { ...ctx.results } },
      startedAt, updatedAt: finishedAt,
    })

    logger.info(`[saga:${definition.name}] committed (sagaId=${sagaId})`)
    return {
      sagaId, name: definition.name,
      success: true,
      results: ctx.results,
      compensated: [],
      startedAt, finishedAt,
    }
  }

  /** Load a persisted saga by id (e.g. for an admin UI). */
  static async get(sagaId: string): Promise<PersistedSaga | null> {
    try {
      const client = cache.getClient()
      if (client.status !== 'ready') return null
      const raw = await client.get(SAGA_KEY_PREFIX + sagaId)
      return raw ? (JSON.parse(raw) as PersistedSaga) : null
    } catch {
      return null
    }
  }

  /** List recent sagas (newest first). Caps at `limit`. */
  static async list(limit = 50): Promise<PersistedSaga[]> {
    try {
      const client = cache.getClient()
      if (client.status !== 'ready') return []
      const keys = await client.keys(SAGA_KEY_PREFIX + '*')
      if (keys.length === 0) return []
      const values = await client.mget(...keys.slice(0, Math.max(limit * 2, limit)))
      const parsed: PersistedSaga[] = []
      for (const v of values) {
        if (!v) continue
        try { parsed.push(JSON.parse(v) as PersistedSaga) } catch {}
      }
      parsed.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      return parsed.slice(0, limit)
    } catch {
      return []
    }
  }
}

// ─── Step execution ─────────────────────────────────────────

async function runStepWithRetry(step: SagaStep, ctx: SagaContext, internalSecret: string): Promise<any> {
  return withSpan(`saga.step:${step.name}`, async (span) => {
    span.setAttributes({
      'buildlish.saga.step': step.name,
      'buildlish.saga.step_kind': step.forward.kind,
      ...(step.forward.kind === 'remote'
        ? { 'buildlish.saga.target_service': step.forward.service }
        : step.forward.kind === 'local'
        ? { 'buildlish.saga.target_model': step.forward.model }
        : {}),
    })

    const maxRetries = step.maxRetries ?? 0
    const backoff = step.backoffMs ?? 200
    let lastErr: any

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await runOp(step.forward, ctx, internalSecret)
        if (attempt > 0) span.setAttribute('buildlish.saga.retries', attempt)
        return result
      } catch (err: any) {
        lastErr = err
        if (attempt < maxRetries) {
          const wait = backoff * Math.pow(2, attempt)
          await sleep(wait)
          logger.warn(`[saga] retry ${attempt + 1}/${maxRetries} for "${step.name}" after ${wait}ms — ${err.message}`)
        }
      }
    }
    throw lastErr
  })
}

async function runCompensations(
  steps: SagaStep[],
  completed: string[],
  ctx: SagaContext,
  internalSecret: string,
): Promise<string[]> {
  const ran: string[] = []
  for (const stepName of [...completed].reverse()) {
    const step = steps.find((s) => s.name === stepName)
    if (!step?.compensate) continue
    try {
      await runOp(step.compensate, ctx, internalSecret)
      ran.push(stepName)
    } catch (err: any) {
      logger.error(`[saga] compensation for "${stepName}" failed (continuing): ${err.message}`)
    }
  }
  return ran
}

async function runOp(op: StepOp, ctx: SagaContext, internalSecret: string): Promise<any> {
  if (op.kind === 'custom') {
    return op.run(ctx)
  }

  if (op.kind === 'local') {
    return runLocal(op, ctx)
  }

  if (op.kind === 'remote') {
    return runRemote(op, ctx, internalSecret)
  }

  throw new Error(`Unknown step op kind: ${(op as any).kind}`)
}

async function runLocal(op: LocalStepOp, ctx: SagaContext): Promise<any> {
  // Lazy import to avoid circular deps
  const { ModelRegistry } = await import('../model/registry')
  const Model = ModelRegistry.get(op.model)
  if (!Model) throw new Error(`Local step: model "${op.model}" not registered`)

  const resolved = resolveInput(op.input, ctx)
  const M = Model as any

  switch (op.op) {
    case 'create':
      return M.create(resolved)
    case 'update': {
      const id = op.idFrom ? op.idFrom(resolved) : resolved?.id
      if (!id) throw new Error(`Local update on "${op.model}" needs idFrom or input.id`)
      return M.update(id, resolved)
    }
    case 'delete': {
      const id = op.idFrom ? op.idFrom(resolved) : resolved?.id || resolved
      if (!id) throw new Error(`Local delete on "${op.model}" needs idFrom or id input`)
      return M.delete(id)
    }
    case 'findById': {
      const id = op.idFrom ? op.idFrom(resolved) : resolved
      return M.findById(id)
    }
    default: {
      const fn = M[op.op]
      if (typeof fn !== 'function') {
        throw new Error(`Model "${op.model}" has no static method "${op.op}"`)
      }
      return fn.call(M, resolved)
    }
  }
}

async function runRemote(op: RemoteStepOp, ctx: SagaContext, internalSecret: string): Promise<any> {
  const baseUrl = ServiceRegistry.getService(op.service)?.manifest.baseUrl
  if (!baseUrl) throw new Error(`Remote step: service "${op.service}" not registered`)

  const resolved = resolveInput(op.input, ctx)
  const path = typeof op.path === 'function' ? op.path(resolved) : op.path
  const url = baseUrl.replace(/\/$/, '') + path

  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'accept': 'application/json',
    'x-request-id': ctx.traceId,
    'x-saga-id': ctx.sagaId,
  }
  if (internalSecret) headers['x-internal-secret'] = internalSecret

  const controller = new AbortController()
  const timeoutMs = op.timeoutMs ?? 30_000
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const init: RequestInit = { method: op.method, headers, signal: controller.signal }
    if (op.method !== 'GET' && op.method !== 'DELETE' && resolved !== undefined) {
      init.body = JSON.stringify(resolved)
    }

    const res = await fetch(url, init)
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Remote ${op.method} ${url} → ${res.status}: ${text.slice(0, 200)}`)
    }
    const ct = res.headers.get('content-type') || ''
    return ct.includes('application/json') ? await res.json() : await res.text()
  } finally {
    clearTimeout(timeout)
  }
}

// ─── Helpers ────────────────────────────────────────────────

function resolveInput(input: any | StepInputFn | undefined, ctx: SagaContext): any {
  if (input === undefined) return undefined
  if (typeof input === 'function') return input({ ...ctx.input, ...ctx.results })
  return input
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

async function persist(saga: PersistedSaga): Promise<void> {
  try {
    const client = cache.getClient()
    if (client.status !== 'ready') return
    await client.set(SAGA_KEY_PREFIX + saga.sagaId, JSON.stringify(saga), 'EX', SAGA_TTL_SECONDS)
  } catch {
    // Best-effort persistence; sagas still run without Redis
  }
}
