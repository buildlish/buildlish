/**
 * Saga engine tests — distributed transactions with compensation.
 *
 * These tests cover the orchestration logic only — local steps, custom
 * steps, retry, and compensation. Remote (HTTP) steps are not exercised
 * here because they require a live ServiceRegistry; the gateway-proxy
 * suite covers that path.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock the noisy bits before importing Saga
vi.mock('@buildlish/core', async () => {
  const actual = await vi.importActual('@buildlish/core') as any
  return {
    ...actual,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  }
})

import { Saga, type SagaDefinition } from '@buildlish/core'

describe('Saga.run', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ─── Happy path with custom steps ────────────────────────

  it('runs all steps in order and returns success', async () => {
    const order: string[] = []
    const def: SagaDefinition = {
      name: 'happy-path',
      steps: [
        { name: 's1', forward: { kind: 'custom', run: async () => { order.push('s1'); return { a: 1 } } } },
        { name: 's2', forward: { kind: 'custom', run: async () => { order.push('s2'); return { b: 2 } } } },
        { name: 's3', forward: { kind: 'custom', run: async () => { order.push('s3'); return { c: 3 } } } },
      ],
    }

    const result = await Saga.run(def)

    expect(result.success).toBe(true)
    expect(order).toEqual(['s1', 's2', 's3'])
    expect(result.results).toEqual({ s1: { a: 1 }, s2: { b: 2 }, s3: { c: 3 } })
    expect(result.compensated).toEqual([])
    expect(result.error).toBeUndefined()
  })

  // ─── Step receives context from previous outputs ─────────

  it('passes input + previous results into step input functions', async () => {
    const seen: any[] = []
    const def: SagaDefinition = {
      name: 'context-flow',
      steps: [
        { name: 's1', forward: { kind: 'custom', run: async () => ({ leadId: 'L-1' }) } },
        {
          name: 's2',
          forward: {
            kind: 'custom',
            run: async (ctx) => {
              seen.push({ ...ctx.input, ...ctx.results })
              return { invoiceId: 'I-1' }
            },
          },
        },
      ],
    }

    const result = await Saga.run(def, { orderId: 'O-1' })

    expect(result.success).toBe(true)
    expect(seen[0]).toMatchObject({ orderId: 'O-1', s1: { leadId: 'L-1' } })
  })

  // ─── Compensation on failure ─────────────────────────────

  it('runs compensations in reverse order when a step fails', async () => {
    const events: string[] = []
    const def: SagaDefinition = {
      name: 'rollback',
      steps: [
        {
          name: 's1',
          forward:    { kind: 'custom', run: async () => { events.push('s1.do');   return { id: 1 } } },
          compensate: { kind: 'custom', run: async () => { events.push('s1.undo'); return null } },
        },
        {
          name: 's2',
          forward:    { kind: 'custom', run: async () => { events.push('s2.do');   return { id: 2 } } },
          compensate: { kind: 'custom', run: async () => { events.push('s2.undo'); return null } },
        },
        {
          name: 's3',
          forward:    { kind: 'custom', run: async () => { events.push('s3.do');   throw new Error('boom') } },
          compensate: { kind: 'custom', run: async () => { events.push('s3.undo'); return null } },
        },
        {
          name: 's4',
          forward:    { kind: 'custom', run: async () => { events.push('s4.do');   return { id: 4 } } },
          compensate: { kind: 'custom', run: async () => { events.push('s4.undo'); return null } },
        },
      ],
    }

    const result = await Saga.run(def)

    expect(result.success).toBe(false)
    expect(result.error?.step).toBe('s3')
    expect(result.error?.message).toContain('boom')
    expect(events).toEqual(['s1.do', 's2.do', 's3.do', 's2.undo', 's1.undo'])
    expect(result.compensated).toEqual(['s2', 's1'])
    // s4 never ran — no compensation
    expect(events).not.toContain('s4.do')
    expect(events).not.toContain('s4.undo')
  })

  // ─── Compensation failures are best-effort ──────────────

  it('continues compensation chain even when a compensation throws', async () => {
    const events: string[] = []
    const def: SagaDefinition = {
      name: 'flaky-compensation',
      steps: [
        {
          name: 's1',
          forward:    { kind: 'custom', run: async () => { events.push('s1.do');   return {} } },
          compensate: { kind: 'custom', run: async () => { events.push('s1.undo'); return null } },
        },
        {
          name: 's2',
          forward:    { kind: 'custom', run: async () => { events.push('s2.do');   return {} } },
          compensate: { kind: 'custom', run: async () => { events.push('s2.undo'); throw new Error('comp-fail') } },
        },
        {
          name: 's3',
          forward:    { kind: 'custom', run: async () => { throw new Error('boom') } },
        },
      ],
    }

    const result = await Saga.run(def)

    expect(result.success).toBe(false)
    // s2 compensation threw, but s1 still got compensated
    expect(events).toEqual(['s1.do', 's2.do', 's2.undo', 's1.undo'])
    // Only s1's compensation completed successfully
    expect(result.compensated).toEqual(['s1'])
  })

  // ─── Steps without compensation ─────────────────────────

  it('skips steps that have no compensation defined', async () => {
    const events: string[] = []
    const def: SagaDefinition = {
      name: 'partial-compensation',
      steps: [
        {
          name: 's1',
          forward:    { kind: 'custom', run: async () => { events.push('s1.do');   return {} } },
          // No compensate
        },
        {
          name: 's2',
          forward:    { kind: 'custom', run: async () => { events.push('s2.do');   return {} } },
          compensate: { kind: 'custom', run: async () => { events.push('s2.undo'); return null } },
        },
        {
          name: 's3',
          forward:    { kind: 'custom', run: async () => { throw new Error('boom') } },
        },
      ],
    }

    const result = await Saga.run(def)

    expect(result.success).toBe(false)
    // Only s2 had compensation; s1 had none and was skipped
    expect(events).toEqual(['s1.do', 's2.do', 's2.undo'])
    expect(result.compensated).toEqual(['s2'])
  })

  // ─── Retry with backoff ─────────────────────────────────

  it('retries a failing step up to maxRetries before triggering compensation', async () => {
    let attempts = 0
    const def: SagaDefinition = {
      name: 'retry',
      steps: [
        {
          name: 's1',
          maxRetries: 3,
          backoffMs: 1, // keep test fast
          forward: {
            kind: 'custom',
            run: async () => {
              attempts++
              if (attempts < 3) throw new Error(`fail-${attempts}`)
              return { ok: true }
            },
          },
        },
      ],
    }

    const result = await Saga.run(def)

    expect(result.success).toBe(true)
    expect(attempts).toBe(3) // failed twice, succeeded on third
    expect(result.results.s1).toEqual({ ok: true })
  })

  it('surfaces the last error when all retries exhausted', async () => {
    let attempts = 0
    const def: SagaDefinition = {
      name: 'retry-exhausted',
      steps: [
        {
          name: 's1',
          maxRetries: 2,
          backoffMs: 1,
          forward: {
            kind: 'custom',
            run: async () => {
              attempts++
              throw new Error(`attempt-${attempts}`)
            },
          },
        },
      ],
    }

    const result = await Saga.run(def)

    expect(result.success).toBe(false)
    expect(attempts).toBe(3) // initial + 2 retries
    expect(result.error?.message).toBe('attempt-3')
  })

  // ─── Saga metadata ──────────────────────────────────────

  it('assigns a sagaId and traceId, records timestamps', async () => {
    const def: SagaDefinition = {
      name: 'metadata',
      steps: [{ name: 's1', forward: { kind: 'custom', run: async () => ({}) } }],
    }

    const result = await Saga.run(def, {}, { traceId: 'trace-xyz' })

    expect(result.sagaId).toMatch(/^[0-9a-f-]{36}$/)
    expect(result.name).toBe('metadata')
    expect(result.startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(result.finishedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  // ─── Empty saga ─────────────────────────────────────────

  it('returns success for an empty saga', async () => {
    const def: SagaDefinition = { name: 'empty', steps: [] }
    const result = await Saga.run(def)
    expect(result.success).toBe(true)
    expect(result.results).toEqual({})
  })
})
