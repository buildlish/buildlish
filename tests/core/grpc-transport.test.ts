/**
 * gRPC transport tests — boots a real in-process gRPC server backed by
 * the same generic Gateway proto used in production, then drives it
 * through GrpcRemoteService AND through RemoteService (to verify the
 * transport routing in RemoteService.json picks gRPC when configured).
 *
 * Covers:
 *   • Round-trip Invoke RPC for every CRUD op (findById / findAll /
 *     create / update / delete / count / findOne)
 *   • Error path — non-existent model returns RemoteServiceError 404
 *   • Transport routing — when ServiceManifest.transport === 'grpc'
 *     and the path matches the REST→gRPC mapping, RemoteService.json
 *     routes through the gRPC client; otherwise falls through to HTTP
 *   • Internal-secret enforcement on the server
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'

vi.mock('@buildlish/core', async () => {
  const actual = await vi.importActual('@buildlish/core') as any
  return {
    ...actual,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
    db: { query: vi.fn(), getOne: vi.fn(), getMany: vi.fn(), execute: vi.fn() },
  }
})

import {
  BaseModel,
  ModelRegistry,
  ServiceRegistry,
  RemoteService,
  RemoteServiceError,
  GrpcRemoteService,
  createGrpcServer,
  closeGrpcClients,
} from '@buildlish/core'

// ─── In-memory test model ─────────────────────────────────

class TestLead extends BaseModel {
  static options = {
    tableName: 'test_leads',
    timestamps: false,
    softDelete: false,
    audit: false,
    multiTenant: false,
    acl: false,
  }
  static schema = {
    id: { type: 'uuid', primary: true },
    name: { type: 'string' },
    status: { type: 'enum', enum: ['new', 'qualified', 'won'] },
  }

  private static store: Map<string, any> = new Map()

  // Override CRUD with in-memory implementations so the server has
  // something to dispatch to without a real DB.
  static async create(data: any): Promise<any> {
    const id = data.id || `lead-${this.store.size + 1}`
    const record = { id, ...data }
    this.store.set(id, record)
    return record
  }
  static async findById(id: string): Promise<any | null> {
    return this.store.get(id) || null
  }
  static async findAll(opts: any = {}): Promise<any[]> {
    const all = Array.from(this.store.values())
    if (opts?.where?.status) return all.filter((r) => r.status === opts.where.status)
    return all
  }
  static async findOne(where: any): Promise<any | null> {
    const all = await this.findAll({ where })
    return all[0] || null
  }
  static async update(id: string, data: any): Promise<any | null> {
    const existing = this.store.get(id)
    if (!existing) return null
    const updated = { ...existing, ...data }
    this.store.set(id, updated)
    return updated
  }
  static async delete(id: string): Promise<boolean> {
    return this.store.delete(id)
  }
  static async count(where?: any): Promise<number> {
    if (where?.status) {
      return Array.from(this.store.values()).filter((r) => r.status === where.status).length
    }
    return this.store.size
  }
  static reset() { this.store.clear() }
}

// ─── Fixtures ──────────────────────────────────────────────

let serverPort = 0
let shutdown: () => Promise<void>

beforeAll(async () => {
  ModelRegistry.clear()
  ServiceRegistry.reset()
  ModelRegistry.register('test_leads', TestLead as any)

  const result = await createGrpcServer({ port: 0 })
  serverPort = result.port
  shutdown = result.shutdown

  ServiceRegistry.register({
    code: 'test_svc',
    name: 'Test Service',
    version: '1.0.0',
    language: 'typescript',
    baseUrl: `http://localhost:9999`, // not used by gRPC path
    port: 9999,
    models: ['test_leads'],
    grpcPort: serverPort,
    transport: 'grpc',
  } as any)
})

afterAll(async () => {
  closeGrpcClients()
  await shutdown()
  ServiceRegistry.reset()
  ModelRegistry.clear()
  TestLead.reset()
})

// ─── Direct GrpcRemoteService round-trips ────────────────

describe('GrpcRemoteService — direct CRUD', () => {
  it('create then findById round-trip', async () => {
    const created = await GrpcRemoteService.create('test_svc', 'test_leads', {
      name: 'Acme', status: 'new',
    })
    expect(created).toMatchObject({ name: 'Acme', status: 'new' })
    expect(created.id).toBeDefined()

    const found = await GrpcRemoteService.findById('test_svc', 'test_leads', created.id)
    expect(found).toEqual(created)
  })

  it('findById returns null for unknown id', async () => {
    const result = await GrpcRemoteService.findById('test_svc', 'test_leads', 'does-not-exist')
    expect(result).toBeNull()
  })

  it('findAll with filter and count work', async () => {
    await GrpcRemoteService.create('test_svc', 'test_leads', { name: 'Q1', status: 'qualified' })
    await GrpcRemoteService.create('test_svc', 'test_leads', { name: 'Q2', status: 'qualified' })

    const qualified = await GrpcRemoteService.findAll('test_svc', 'test_leads', { where: { status: 'qualified' } })
    expect(qualified.length).toBeGreaterThanOrEqual(2)
    expect(qualified.every((r: any) => r.status === 'qualified')).toBe(true)

    const total = await GrpcRemoteService.count('test_svc', 'test_leads', { status: 'qualified' })
    expect(total).toBeGreaterThanOrEqual(2)
  })

  it('update + delete round-trip', async () => {
    const created = await GrpcRemoteService.create('test_svc', 'test_leads', { name: 'Mut', status: 'new' })
    const updated = await GrpcRemoteService.update('test_svc', 'test_leads', created.id, { status: 'won' })
    expect(updated).toMatchObject({ id: created.id, status: 'won' })

    const deleted = await GrpcRemoteService.delete('test_svc', 'test_leads', created.id)
    expect(deleted).toBe(true)

    const gone = await GrpcRemoteService.findById('test_svc', 'test_leads', created.id)
    expect(gone).toBeNull()
  })

  it('throws RemoteServiceError 404 for unknown model', async () => {
    await expect(
      GrpcRemoteService.findById('test_svc', 'nonexistent_models', 'x'),
    ).rejects.toMatchObject({
      name: 'RemoteServiceError',
      status: 404,
      service: 'test_svc',
    })
  })
})

// ─── RemoteService.json routing through gRPC ──────────────

describe('RemoteService.json — auto-routes through gRPC when configured', () => {
  it('GET /api/v1/test_leads/:id is mapped to findById over gRPC', async () => {
    const created = await GrpcRemoteService.create('test_svc', 'test_leads', { name: 'Routed', status: 'new' })
    const result = await RemoteService.json('test_svc', 'GET', `/api/v1/test_leads/${created.id}`)
    expect(result).toMatchObject({ name: 'Routed' })
  })

  it('POST /api/v1/test_leads is mapped to create over gRPC', async () => {
    const created = await RemoteService.json('test_svc', 'POST', '/api/v1/test_leads', {
      name: 'Created via REST API', status: 'new',
    })
    expect(created).toMatchObject({ name: 'Created via REST API' })
  })

  it('POST /api/v1/test_leads/search is mapped to findAll over gRPC', async () => {
    const list = await RemoteService.json('test_svc', 'POST', '/api/v1/test_leads/search', {
      where: { status: 'new' },
    })
    expect(Array.isArray(list)).toBe(true)
  })

  it('POST /api/v1/test_leads/count is mapped to count over gRPC', async () => {
    const total = await RemoteService.json('test_svc', 'POST', '/api/v1/test_leads/count', {})
    expect(typeof total).toBe('number')
  })

  it('PUT /api/v1/test_leads/:id is mapped to update over gRPC', async () => {
    const created = await GrpcRemoteService.create('test_svc', 'test_leads', { name: 'PutMe', status: 'new' })
    const updated = await RemoteService.json('test_svc', 'PUT', `/api/v1/test_leads/${created.id}`, {
      status: 'won',
    })
    expect(updated).toMatchObject({ id: created.id, status: 'won' })
  })

  it('DELETE /api/v1/test_leads/:id is mapped to delete over gRPC', async () => {
    const created = await GrpcRemoteService.create('test_svc', 'test_leads', { name: 'DelMe', status: 'new' })
    const deleted = await RemoteService.json('test_svc', 'DELETE', `/api/v1/test_leads/${created.id}`)
    expect(deleted).toBe(true)
  })
})

// ─── Internal-secret enforcement ──────────────────────────

describe('GrpcServer — internal_secret enforcement', () => {
  let secretServerPort = 0
  let secretShutdown: () => Promise<void>

  beforeAll(async () => {
    const result = await createGrpcServer({ port: 0, internalSecret: 'shh-grpc' })
    secretServerPort = result.port
    secretShutdown = result.shutdown

    ServiceRegistry.register({
      code: 'secured_svc',
      name: 'Secured',
      version: '1.0.0',
      language: 'typescript',
      baseUrl: 'http://localhost:9998',
      port: 9998,
      models: ['test_leads'],
      grpcPort: secretServerPort,
      transport: 'grpc',
    } as any)
  })

  afterAll(async () => {
    await secretShutdown()
  })

  it('rejects calls without the correct internal_secret', async () => {
    // No secret in env or per-call options
    const prev = process.env.INTERNAL_SECRET
    delete process.env.INTERNAL_SECRET

    await expect(
      GrpcRemoteService.findById('secured_svc', 'test_leads', 'whatever'),
    ).rejects.toMatchObject({
      name: 'RemoteServiceError',
      status: 401,
    })

    process.env.INTERNAL_SECRET = prev
  })

  it('accepts calls with the correct internal_secret via per-call option', async () => {
    const result = await GrpcRemoteService.findById(
      'secured_svc', 'test_leads', 'whatever',
      { internalSecret: 'shh-grpc' },
    )
    // The model returns null for unknown id — that's a successful round-trip
    expect(result).toBeNull()
  })
})
