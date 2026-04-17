import { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { eventBus, EventPayload } from '../../events'
import { ModelRegistry } from '../../model/registry'
import { config } from '../../config'
import { logger } from '../../logger'

// ── Types ──────────────────────────────────────────

interface SSEClient {
  id: string
  res: Response
  userId: string
  tenantId: string
  subscriptions: Set<string>
  unsubscribers: Array<() => void>
  lastEventId: number
  connectedAt: Date
}

// ── State ──────────────────────────────────────────

const clients = new Map<string, SSEClient>()
let eventCounter = 0

// ── Auth ───────────────────────────────────────────

function authenticateSSE(req: Request): { userId: string; tenantId: string } | null {
  const token = (req.query.token as string) || req.headers.authorization?.replace('Bearer ', '')
  if (!token) return null
  try {
    const secret = config.get('JWT_SECRET')
    const payload = jwt.verify(token, secret) as any
    return {
      userId: payload.userId,
      tenantId: payload.tenantId || '00000000-0000-0000-0000-000000000000',
    }
  } catch {
    return null
  }
}

// ── SSE formatting ─────────────────────────────────

function formatSSE(event: string, data: any, id: number): string {
  return `id: ${id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`
}

// ── CRUD action types we stream ────────────────────

const CRUD_ACTIONS = new Set(['created', 'updated', 'deleted'])

// ── Main SSE handler ───────────────────────────────

export function handleSSEStream(req: Request, res: Response): void {
  const auth = authenticateSSE(req)
  if (!auth) {
    res.status(401).json({ success: false, error: 'Authentication required' })
    return
  }

  // Parse subscriptions
  const subscribeParam = (req.query.subscribe as string) || '*'
  const subscriptions = new Set(
    subscribeParam === '*' ? ['*'] : subscribeParam.split(',').map(s => s.trim().toLowerCase())
  )

  // Validate model names (unless wildcard)
  if (!subscriptions.has('*')) {
    const allModels = ModelRegistry.getAllModels()
    for (const modelName of subscriptions) {
      if (!allModels.has(modelName)) {
        res.status(400).json({ success: false, error: `Unknown model: ${modelName}` })
        return
      }
    }
  }

  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  const clientId = `sse_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

  // Send connection event
  res.write(formatSSE('connected', {
    clientId,
    subscriptions: Array.from(subscriptions),
  }, ++eventCounter))

  const client: SSEClient = {
    id: clientId,
    res,
    userId: auth.userId,
    tenantId: auth.tenantId,
    subscriptions,
    unsubscribers: [],
    lastEventId: parseInt(req.headers['last-event-id'] as string) || 0,
    connectedAt: new Date(),
  }

  // Subscribe to EventBus
  if (subscriptions.has('*')) {
    const unsub = eventBus.subscribe('*', (payload: EventPayload & { event?: string }) => {
      const eventName = (payload as any).event as string
      if (!eventName) return

      const [model, action] = eventName.split(':') as [string, string]
      if (!action || !CRUD_ACTIONS.has(action)) return

      // Tenant isolation
      if (payload.tenantId && payload.tenantId !== auth.tenantId) return

      const id = ++eventCounter
      try {
        res.write(formatSSE(`record:${action}`, {
          model,
          action,
          data: payload.data,
          userId: payload.userId,
          timestamp: payload.timestamp,
        }, id))
      } catch {
        // Client may have disconnected
      }
      client.lastEventId = id
    })
    client.unsubscribers.push(unsub)
  } else {
    for (const modelName of subscriptions) {
      for (const action of CRUD_ACTIONS) {
        const eventKey = `${modelName}:${action}`
        const unsub = eventBus.subscribe(eventKey, (payload: EventPayload) => {
          if (payload.tenantId && payload.tenantId !== auth.tenantId) return
          const id = ++eventCounter
          try {
            res.write(formatSSE(`record:${action}`, {
              model: modelName,
              action,
              data: payload.data,
              userId: payload.userId,
              timestamp: payload.timestamp,
            }, id))
          } catch {
            // Client may have disconnected
          }
          client.lastEventId = id
        })
        client.unsubscribers.push(unsub)
      }
    }
  }

  clients.set(clientId, client)

  // Heartbeat every 30 seconds
  const heartbeat = setInterval(() => {
    try {
      res.write(formatSSE('heartbeat', { time: new Date().toISOString() }, ++eventCounter))
    } catch {
      clearInterval(heartbeat)
    }
  }, 30_000)

  // Cleanup on disconnect
  req.on('close', () => {
    clearInterval(heartbeat)
    for (const unsub of client.unsubscribers) unsub()
    clients.delete(clientId)
    logger.info(`SSE client disconnected: ${clientId}`)
  })

  logger.info(`SSE client connected: ${clientId} (user: ${auth.userId}, subs: ${subscribeParam})`)
}

// ── Admin helpers ──────────────────────────────────

export function getSSEClientCount(): number {
  return clients.size
}

export function getSSEClients(): Array<{
  id: string
  userId: string
  subscriptions: string[]
  connectedAt: Date
}> {
  return Array.from(clients.values()).map(c => ({
    id: c.id,
    userId: c.userId,
    subscriptions: Array.from(c.subscriptions),
    connectedAt: c.connectedAt,
  }))
}
