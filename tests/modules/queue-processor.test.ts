/**
 * QueueProcessor tests — validates job routing, handler registration, and enqueue logic.
 * These are unit tests that mock the database layer.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock the database and models before importing
vi.mock('@buildlish/core', () => ({
  db: {
    query: vi.fn().mockResolvedValue({ rows: [] }),
    execute: vi.fn().mockResolvedValue(0),
    getOne: vi.fn().mockResolvedValue(null),
  },
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}))

vi.mock('../../modules/queue/models/QueueJob.model', () => ({
  QueueJob: {
    create: vi.fn().mockResolvedValue({ id: 'job-1', status: 'pending' }),
    findById: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue({ data: [] }),
    getTableName: () => 'queue_jobs',
  },
}))

vi.mock('../../modules/queue/models/QueueWorker.model', () => ({
  QueueWorker: {
    create: vi.fn().mockResolvedValue({ id: 'worker-1' }),
    findById: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockResolvedValue(null),
    getTableName: () => 'queue_workers',
  },
}))

import { QueueProcessor } from '../../modules/queue/src/QueueProcessor'
import { QueueJob } from '../../modules/queue/models/QueueJob.model'

describe('QueueProcessor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('enqueue', () => {
    it('creates a job record with correct defaults', async () => {
      await QueueProcessor.enqueue({
        name: 'Test Job',
        jobType: 'webhook',
        payload: { url: 'https://example.com' },
      })

      expect(QueueJob.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Job',
          queue: 'default',
          jobType: 'webhook',
          payload: { url: 'https://example.com' },
          status: 'pending',
          priority: 10,
          maxAttempts: 3,
        })
      )
    })

    it('respects custom queue and priority', async () => {
      await QueueProcessor.enqueue({
        name: 'High Priority Email',
        jobType: 'email',
        payload: { to: 'test@example.com', subject: 'Test' },
        queue: 'emails',
        priority: 1,
        maxAttempts: 5,
      })

      expect(QueueJob.create).toHaveBeenCalledWith(
        expect.objectContaining({
          queue: 'emails',
          priority: 1,
          maxAttempts: 5,
        })
      )
    })

    it('includes optional reference fields', async () => {
      await QueueProcessor.enqueue({
        name: 'Order Report',
        jobType: 'report',
        payload: { model: 'sales_orders', templateId: 'tpl-1' },
        module: 'sales',
        referenceModel: 'sales_orders',
        referenceId: 'order-123',
      })

      expect(QueueJob.create).toHaveBeenCalledWith(
        expect.objectContaining({
          module: 'sales',
          referenceModel: 'sales_orders',
          referenceId: 'order-123',
        })
      )
    })
  })

  describe('registerHandler', () => {
    it('registers a custom handler for a job type', () => {
      const handler = vi.fn().mockResolvedValue({ done: true })
      QueueProcessor.registerHandler('custom_import', handler)

      // The handler should be callable (we can't easily test internal map,
      // but we verify it doesn't throw)
      expect(() => QueueProcessor.registerHandler('another_type', handler)).not.toThrow()
    })
  })

  describe('getStats', () => {
    it('returns queue statistics', async () => {
      const { db } = await import('@buildlish/core')
      ;(db.query as any).mockResolvedValueOnce({
        rows: [
          { status: 'pending', count: 5, avgDurationMs: null },
          { status: 'completed', count: 100, avgDurationMs: 250 },
          { status: 'failed', count: 3, avgDurationMs: 1500 },
        ],
      })

      const stats = await QueueProcessor.getStats()

      expect(stats.statuses).toBeDefined()
      expect(stats.statuses.pending.count).toBe(5)
      expect(stats.statuses.completed.count).toBe(100)
      expect(stats.statuses.completed.avgDurationMs).toBe(250)
      expect(stats.concurrency).toBe(5)
    })
  })
})

describe('QueueProcessor handler routing', () => {
  it('supports registering multiple handlers without conflict', () => {
    const handler1 = vi.fn()
    const handler2 = vi.fn()

    QueueProcessor.registerHandler('type_a', handler1)
    QueueProcessor.registerHandler('type_b', handler2)

    // Both registered without error
    expect(handler1).not.toHaveBeenCalled()
    expect(handler2).not.toHaveBeenCalled()
  })

  it('enqueue sets scheduledAt to null when not provided', async () => {
    await QueueProcessor.enqueue({
      name: 'Immediate Job',
      jobType: 'server_action',
      payload: { targetModel: 'users', targetAction: 'sync' },
    })

    expect(QueueJob.create).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduledAt: null,
      })
    )
  })

  it('enqueue passes through scheduledAt when provided', async () => {
    const scheduled = '2026-04-01T10:00:00Z'
    await QueueProcessor.enqueue({
      name: 'Scheduled Job',
      jobType: 'email',
      payload: { to: 'a@b.com', subject: 'hi' },
      scheduledAt: scheduled,
    })

    expect(QueueJob.create).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduledAt: scheduled,
      })
    )
  })
})
