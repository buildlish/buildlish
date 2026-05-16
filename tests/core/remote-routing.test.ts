/**
 * Remote routing tests — validates the transparent service-to-service
 * proxy added to BaseModel via ServiceRegistry + RemoteService.
 *
 * Strategy:
 *   • Register a fake service in ServiceRegistry that "owns" a model.
 *   • Stub global.fetch so any HTTP call from RemoteService returns
 *     deterministic JSON.
 *   • Call standard BaseModel methods (findById, findAll, create, etc.)
 *     and assert the fetch URL/method/body match the REST convention.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

vi.mock('@buildlish/core', async () => {
  const actual = await vi.importActual('@buildlish/core') as any
  return {
    ...actual,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
    db: { query: vi.fn(), getOne: vi.fn(), getMany: vi.fn(), execute: vi.fn() },
  }
})

import {
  BaseModel, ModelRegistry, ServiceRegistry, RemoteService,
} from '@buildlish/core'

// ─── Fake model registered as remote ────────────────────────

class RemoteCrmLead extends BaseModel {
  static options = {
    tableName: 'crm_leads',
    timestamps: true,
    softDelete: false,
    audit: false,
    multiTenant: false,
    acl: false,
  }
  static schema = {
    id: { type: 'uuid', primary: true },
    name: { type: 'string' },
    status: { type: 'enum', enum: ['new', 'qualified', 'won', 'lost'] },
  }
}

// ─── Helpers ───────────────────────────────────────────────

interface CapturedCall {
  url: string
  method: string
  headers: Record<string, string>
  body?: any
}

let captured: CapturedCall[] = []
let nextResponse: { status: number; body: any } = { status: 200, body: null }

function stubFetch() {
  const originalFetch = global.fetch
  global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : (input as URL).href ?? String(input)
    const method = init?.method || 'GET'
    const headers: Record<string, string> = {}
    if (init?.headers) {
      const h = init.headers as Record<string, string>
      for (const key of Object.keys(h)) headers[key.toLowerCase()] = h[key]!
    }
    const body = init?.body ? JSON.parse(init.body as string) : undefined
    captured.push({ url, method, headers, body })
    return new Response(JSON.stringify(nextResponse.body), {
      status: nextResponse.status,
      headers: { 'content-type': 'application/json' },
    })
  }) as any
  return () => { global.fetch = originalFetch }
}

describe('Cross-server BaseModel proxy', () => {
  let restoreFetch: () => void

  beforeEach(() => {
    ModelRegistry.clear()
    ServiceRegistry.reset()
    ModelRegistry.register('crm_leads', RemoteCrmLead as any)
    // Register a fake CRM service that owns crm_leads
    ServiceRegistry.register({
      code: 'crm',
      name: 'CRM',
      version: '1.0.0',
      language: 'typescript',
      baseUrl: 'http://crm.local:8003',
      port: 8003,
      models: ['crm_leads'],
    })
    captured = []
    nextResponse = { status: 200, body: null }
    restoreFetch = stubFetch()
  })

  afterEach(() => {
    restoreFetch()
    ServiceRegistry.reset()
    ModelRegistry.clear()
  })

  it('getRemoteServiceCode returns the owning service', () => {
    expect((RemoteCrmLead as any).getRemoteServiceCode()).toBe('crm')
  })

  it('findById proxies to GET /api/v1/{table}/{id} on the right service', async () => {
    nextResponse = { status: 200, body: { success: true, data: { id: 'lead-1', name: 'Acme' } } }

    const result = await (RemoteCrmLead as any).findById('lead-1')

    expect(captured).toHaveLength(1)
    expect(captured[0]!.method).toBe('GET')
    expect(captured[0]!.url).toBe('http://crm.local:8003/api/v1/crm_leads/lead-1')
    expect(result).toEqual({ id: 'lead-1', name: 'Acme' })
  })

  it('findById returns null on 404 instead of throwing', async () => {
    nextResponse = { status: 404, body: { success: false, error: 'Not found' } }

    const result = await (RemoteCrmLead as any).findById('missing')
    expect(result).toBeNull()
  })

  it('findAll proxies to POST /api/v1/{table}/search with the full QueryOptions payload', async () => {
    nextResponse = {
      status: 200,
      body: { success: true, data: [{ id: 'lead-1' }, { id: 'lead-2' }] },
    }

    const opts = {
      where: { status: 'qualified' },
      domain: [['amount', '>', 1000]],
      orderBy: ['-createdAt'],
      limit: 50,
    }
    const result = await (RemoteCrmLead as any).findAll(opts)

    expect(captured).toHaveLength(1)
    expect(captured[0]!.method).toBe('POST')
    expect(captured[0]!.url).toBe('http://crm.local:8003/api/v1/crm_leads/search')
    expect(captured[0]!.body).toEqual(opts)
    expect(result).toEqual([{ id: 'lead-1' }, { id: 'lead-2' }])
  })

  it('findAll handles bare-array responses too', async () => {
    nextResponse = { status: 200, body: [{ id: 'lead-1' }] }
    const result = await (RemoteCrmLead as any).findAll()
    expect(result).toEqual([{ id: 'lead-1' }])
  })

  it('create proxies to POST /api/v1/{table} with the data', async () => {
    nextResponse = { status: 200, body: { success: true, data: { id: 'new-1', name: 'NewCo' } } }

    const result = await (RemoteCrmLead as any).create({ name: 'NewCo', status: 'new' })

    expect(captured).toHaveLength(1)
    expect(captured[0]!.method).toBe('POST')
    expect(captured[0]!.url).toBe('http://crm.local:8003/api/v1/crm_leads')
    expect(captured[0]!.body).toEqual({ name: 'NewCo', status: 'new' })
    expect(result).toEqual({ id: 'new-1', name: 'NewCo' })
  })

  it('update proxies to PUT /api/v1/{table}/{id}', async () => {
    nextResponse = { status: 200, body: { success: true, data: { id: 'lead-1', status: 'won' } } }

    const result = await (RemoteCrmLead as any).update('lead-1', { status: 'won' })

    expect(captured[0]!.method).toBe('PUT')
    expect(captured[0]!.url).toBe('http://crm.local:8003/api/v1/crm_leads/lead-1')
    expect(captured[0]!.body).toEqual({ status: 'won' })
    expect(result).toEqual({ id: 'lead-1', status: 'won' })
  })

  it('update returns null on 404', async () => {
    nextResponse = { status: 404, body: { success: false, error: 'Not found' } }
    const result = await (RemoteCrmLead as any).update('missing', { status: 'won' })
    expect(result).toBeNull()
  })

  it('delete proxies to DELETE /api/v1/{table}/{id}', async () => {
    nextResponse = { status: 200, body: { success: true } }

    const ok = await (RemoteCrmLead as any).delete('lead-1')

    expect(captured[0]!.method).toBe('DELETE')
    expect(captured[0]!.url).toBe('http://crm.local:8003/api/v1/crm_leads/lead-1')
    expect(ok).toBe(true)
  })

  it('delete with force=true adds ?force=true', async () => {
    nextResponse = { status: 200, body: { success: true } }

    await (RemoteCrmLead as any).delete('lead-1', true)

    expect(captured[0]!.url).toBe('http://crm.local:8003/api/v1/crm_leads/lead-1?force=true')
  })

  it('delete returns false on 404', async () => {
    nextResponse = { status: 404, body: { success: false } }
    const ok = await (RemoteCrmLead as any).delete('missing')
    expect(ok).toBe(false)
  })

  it('count proxies to POST /api/v1/{table}/count', async () => {
    nextResponse = { status: 200, body: { success: true, data: { count: 42 } } }

    const total = await (RemoteCrmLead as any).count({ status: 'qualified' })

    expect(captured[0]!.method).toBe('POST')
    expect(captured[0]!.url).toBe('http://crm.local:8003/api/v1/crm_leads/count')
    expect(captured[0]!.body).toMatchObject({ where: { status: 'qualified' } })
    expect(total).toBe(42)
  })

  it('count accepts a domain expression in the payload', async () => {
    nextResponse = { status: 200, body: { success: true, data: { count: 5 } } }

    await (RemoteCrmLead as any).count(undefined, [['amount', '>', 1000]])

    expect(captured[0]!.body).toEqual({
      where: undefined,
      domain: [['amount', '>', 1000]],
    })
  })

  it('findOne delegates through findAll → POST /search with limit:1', async () => {
    nextResponse = {
      status: 200,
      body: { success: true, data: [{ id: 'lead-99', name: 'OneCo' }] },
    }

    const result = await (RemoteCrmLead as any).findOne({ name: 'OneCo' })

    expect(captured[0]!.method).toBe('POST')
    expect(captured[0]!.url).toBe('http://crm.local:8003/api/v1/crm_leads/search')
    expect(captured[0]!.body).toMatchObject({ where: { name: 'OneCo' }, limit: 1 })
    expect(result).toEqual({ id: 'lead-99', name: 'OneCo' })
  })

  it('local models (not registered with a service) bypass remote routing', () => {
    // Re-register with no remote service entry
    ServiceRegistry.reset()
    ModelRegistry.register('crm_leads', RemoteCrmLead as any)

    expect((RemoteCrmLead as any).getRemoteServiceCode()).toBeUndefined()
  })
})

// ─── RemoteService client tests ────────────────────────────

describe('RemoteService', () => {
  let restoreFetch: () => void

  beforeEach(() => {
    ServiceRegistry.reset()
    ServiceRegistry.register({
      code: 'inventory',
      name: 'Inventory',
      version: '1.0.0',
      language: 'typescript',
      baseUrl: 'http://inv.local:8004',
      port: 8004,
      models: ['stock'],
    })
    captured = []
    nextResponse = { status: 200, body: null }
    restoreFetch = stubFetch()
  })

  afterEach(() => {
    restoreFetch()
    ServiceRegistry.reset()
  })

  it('GET unwraps Buildlish {success, data} envelope', async () => {
    nextResponse = { status: 200, body: { success: true, data: { qty: 7 } } }
    const result = await RemoteService.get('inventory', '/api/v1/stock/abc')
    expect(result).toEqual({ qty: 7 })
  })

  it('returns the raw body when there is no envelope', async () => {
    nextResponse = { status: 200, body: { qty: 7 } }
    const result = await RemoteService.get('inventory', '/api/v1/stock/abc')
    expect(result).toEqual({ qty: 7 })
  })

  it('POST forwards the body as JSON', async () => {
    nextResponse = { status: 200, body: { success: true, data: { id: 'r-1' } } }
    await RemoteService.post('inventory', '/api/v1/reservations', { sku: 'X', qty: 3 })
    expect(captured[0]!.method).toBe('POST')
    expect(captured[0]!.body).toEqual({ sku: 'X', qty: 3 })
  })

  it('throws RemoteServiceError with status + parsed body on non-2xx', async () => {
    nextResponse = { status: 400, body: { success: false, error: 'Bad data' } }
    await expect(RemoteService.get('inventory', '/api/v1/stock/bad')).rejects.toMatchObject({
      name: 'RemoteServiceError',
      status: 400,
      service: 'inventory',
      path: '/api/v1/stock/bad',
      message: 'Bad data',
    })
  })

  it('throws 503 when the service is not registered', async () => {
    await expect(RemoteService.get('nonexistent', '/api/v1/anything')).rejects.toMatchObject({
      name: 'RemoteServiceError',
      status: 503,
    })
  })

  it('includes x-internal-secret + x-request-id in outgoing headers', async () => {
    nextResponse = { status: 200, body: { success: true, data: null } }
    process.env.INTERNAL_SECRET = 'shh-secret'
    await RemoteService.get('inventory', '/api/v1/stock')
    expect(captured[0]!.headers['x-internal-secret']).toBe('shh-secret')
    expect(captured[0]!.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/)
    delete process.env.INTERNAL_SECRET
  })
})
