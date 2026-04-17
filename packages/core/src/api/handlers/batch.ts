import { Request } from 'express'
import { ModelRegistry } from '../../model/registry'
import { ApiValidationError } from '../../security/errors'
import { handleList } from './list'
import { handleGetById } from './get'
import { handleCreate } from './create'
import { handleUpdate, handlePartialUpdate } from './update'
import { handleDelete } from './delete'
import { handleCount } from './count'
import { handleAction } from './action'
import { handleAggregate } from './aggregate'
import type { ApiOptions } from '../types'

// ── Types ──────────────────────────────────────────

export interface BatchSubRequest {
  /** Client-assigned correlation ID */
  id: string
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  body?: any
  headers?: Record<string, string>
  /** IDs of requests that must complete first */
  dependsOn?: string[]
}

export interface BatchSubResponse {
  id: string
  status: number
  body: any
}

interface BatchPayload {
  requests: BatchSubRequest[]
  /** Force sequential execution (default: parallel) */
  sequential?: boolean
}

// ── $ref resolution ────────────────────────────────

function resolveRefs(body: any, results: Map<string, BatchSubResponse>): any {
  if (typeof body === 'string' && body.startsWith('$ref:')) {
    const rest = body.slice(5)
    const dotIdx = rest.indexOf('.')
    const refId = dotIdx === -1 ? rest : rest.slice(0, dotIdx)
    const pathParts = dotIdx === -1 ? [] : rest.slice(dotIdx + 1).split('.')
    const refResult = results.get(refId)
    if (!refResult || refResult.status >= 400) return body
    let value: any = refResult.body
    for (const part of pathParts) {
      if (value == null) return null
      value = value[part]
    }
    return value
  }
  if (Array.isArray(body)) return body.map(item => resolveRefs(item, results))
  if (body && typeof body === 'object') {
    const resolved: any = {}
    for (const [key, val] of Object.entries(body)) {
      resolved[key] = resolveRefs(val, results)
    }
    return resolved
  }
  return body
}

// ── Path parsing ───────────────────────────────────

const PATH_REGEX = /^\/api\/v1\/([a-z_]+)(?:\/([0-9a-f-]{36}))?(?:\/(action|count|aggregate))?(?:\/(.+))?$/

function parseBatchPath(path: string): { modelName: string; recordId: string | null; subRoute: string | null; extra: string | null } | null {
  const match = path.match(PATH_REGEX)
  if (!match || !match[1]) return null
  return {
    modelName: match[1],
    recordId: match[2] || null,
    subRoute: match[3] || null,
    extra: match[4] || null,
  }
}

// ── Execute single sub-request ─────────────────────

async function executeSingle(
  req: BatchSubRequest,
  options: ApiOptions,
  results: Map<string, BatchSubResponse>
): Promise<BatchSubResponse> {
  const parsed = parseBatchPath(req.path)
  if (!parsed) {
    return { id: req.id, status: 400, body: { success: false, error: `Invalid path: ${req.path}` } }
  }

  const modelClass = ModelRegistry.get(parsed.modelName)
  if (!modelClass) {
    return { id: req.id, status: 404, body: { success: false, error: `Model not found: ${parsed.modelName}` } }
  }

  // Resolve $ref tokens in body
  const body = req.body ? resolveRefs(req.body, results) : undefined

  // Build minimal Request-like object for handler reuse
  const fakeReq = {
    params: { id: parsed.recordId, method: parsed.extra } as any,
    query: {} as any,
    body,
    headers: { ...req.headers },
  } as Request

  try {
    let result: any
    let status = 200

    switch (req.method) {
      case 'GET':
        if (parsed.subRoute === 'count') {
          result = await handleCount(modelClass, fakeReq, options)
        } else if (parsed.recordId) {
          result = await handleGetById(modelClass, fakeReq)
        } else {
          result = await handleList(modelClass, fakeReq, options)
        }
        break

      case 'POST':
        if (parsed.subRoute === 'action' && parsed.extra) {
          fakeReq.params.method = parsed.extra
          result = await handleAction(modelClass, fakeReq)
        } else if (parsed.subRoute === 'aggregate') {
          result = await handleAggregate(modelClass, fakeReq)
        } else {
          result = await handleCreate(modelClass, fakeReq, options)
          status = 201
        }
        break

      case 'PUT':
        if (!parsed.recordId) throw new ApiValidationError('ID required for PUT')
        result = await handleUpdate(modelClass, fakeReq, options)
        break

      case 'PATCH':
        if (!parsed.recordId) throw new ApiValidationError('ID required for PATCH')
        result = await handlePartialUpdate(modelClass, fakeReq)
        break

      case 'DELETE':
        if (!parsed.recordId) throw new ApiValidationError('ID required for DELETE')
        result = await handleDelete(modelClass, fakeReq)
        break

      default:
        return { id: req.id, status: 405, body: { success: false, error: `Unsupported method: ${req.method}` } }
    }

    return { id: req.id, status, body: result }
  } catch (error: any) {
    const status = error.statusCode || error.status || 500
    return {
      id: req.id,
      status,
      body: { success: false, error: error.message, code: error.code },
    }
  }
}

// ── Main batch handler ─────────────────────────────

export async function handleBatch(
  req: Request,
  options: ApiOptions
): Promise<{ success: boolean; responses: BatchSubResponse[] }> {
  const payload: BatchPayload = req.body

  if (!payload.requests || !Array.isArray(payload.requests)) {
    throw new ApiValidationError('requests array is required')
  }

  if (payload.requests.length === 0) {
    throw new ApiValidationError('requests array must not be empty')
  }

  if (payload.requests.length > 50) {
    throw new ApiValidationError('Maximum 50 requests per batch')
  }

  // Validate unique IDs and required fields
  const ids = new Set<string>()
  for (const r of payload.requests) {
    if (!r.id || !r.method || !r.path) {
      throw new ApiValidationError('Each request must have id, method, and path')
    }
    if (ids.has(r.id)) {
      throw new ApiValidationError(`Duplicate request id: ${r.id}`)
    }
    ids.add(r.id)
  }

  const results = new Map<string, BatchSubResponse>()
  const hasDependencies = payload.sequential || payload.requests.some(r => r.dependsOn?.length)

  if (hasDependencies) {
    // Dependency-aware execution with topological sort
    const executed = new Set<string>()
    let pending = [...payload.requests]

    while (pending.length > 0) {
      const ready: BatchSubRequest[] = []
      const stillPending: BatchSubRequest[] = []

      for (const r of pending) {
        const deps = r.dependsOn || []
        if (deps.every(d => executed.has(d))) {
          ready.push(r)
        } else {
          stillPending.push(r)
        }
      }

      if (ready.length === 0) {
        // Circular dependency — fail remaining
        for (const r of stillPending) {
          results.set(r.id, {
            id: r.id,
            status: 400,
            body: { success: false, error: 'Circular or unresolvable dependency' },
          })
        }
        break
      }

      // Execute current batch level in parallel
      const batchResults = await Promise.all(
        ready.map(r => executeSingle(r, options, results))
      )
      for (const br of batchResults) {
        results.set(br.id, br)
        executed.add(br.id)
      }

      pending = stillPending
    }
  } else {
    // Full parallel execution
    const all = await Promise.all(
      payload.requests.map(r => executeSingle(r, options, results))
    )
    for (const br of all) {
      results.set(br.id, br)
    }
  }

  // Return in original request order
  const responses = payload.requests.map(r => results.get(r.id)!)

  return { success: true, responses }
}
