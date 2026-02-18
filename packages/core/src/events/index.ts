import { EventEmitter } from 'events'
import { logger } from '../logger'

export interface EventPayload {
  timestamp: Date
  tenantId?: string
  userId?: string
  data: any
}

export type EventHandler<T = any> = (payload: EventPayload & { data: T }) => void | Promise<void>

class EventBus extends EventEmitter {
  private handlers = new Map<string, Set<EventHandler>>()
  private middleware: Array<(event: string, payload: EventPayload) => Promise<boolean>> = []

  constructor() {
    super()
    this.setMaxListeners(0)
  }

  subscribe<T = any>(event: string, handler: EventHandler<T>): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set())
    }

    this.handlers.get(event)!.add(handler)

    const wrappedHandler = async (payload: EventPayload) => {
      try {
        await handler(payload as EventPayload & { data: T })
      } catch (error) {
        logger.error(`Error in event handler for ${event}`, error)
      }
    }

    this.on(event, wrappedHandler)

    return () => {
      this.off(event, wrappedHandler)
      this.handlers.get(event)?.delete(handler)
    }
  }

  async publish<T = any>(event: string, data: T, metadata?: Partial<EventPayload>): Promise<void> {
    const payload: EventPayload = {
      timestamp: new Date(),
      data,
      ...metadata
    }

    for (const mw of this.middleware) {
      const shouldContinue = await mw(event, payload)
      if (!shouldContinue) {
        logger.warn(`Event ${event} blocked by middleware`)
        return
      }
    }

    logger.debug(`Publishing event: ${event}`, payload)

    this.emit(event, payload)

    setImmediate(() => {
      this.emit('*', { event, ...payload })
    })
  }

  override once<T = any>(event: string, handler: EventHandler<T>): this {
    const wrappedHandler = (payload: EventPayload) => {
      handler(payload as EventPayload & { data: T })
    }
    super.once(event, wrappedHandler)
    return this
  }

  unsubscribe(event: string, handler?: EventHandler): void {
    if (handler) {
      this.off(event, handler)
      this.handlers.get(event)?.delete(handler)
    } else {
      this.removeAllListeners(event)
      this.handlers.delete(event)
    }
  }

  unsubscribeAll(): void {
    this.removeAllListeners()
    this.handlers.clear()
  }

  use(middleware: (event: string, payload: EventPayload) => Promise<boolean>): void {
    this.middleware.push(middleware)
  }

  getHandlers(event: string): Set<EventHandler> | undefined {
    return this.handlers.get(event)
  }

  getAllEvents(): string[] {
    return Array.from(this.handlers.keys())
  }

  getEventCount(event: string): number {
    return this.handlers.get(event)?.size || 0
  }

  async waitFor<T = any>(
    event: string,
    timeout = 5000
  ): Promise<EventPayload & { data: T }> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Timeout waiting for event: ${event}`))
      }, timeout)

      this.once<T>(event, (payload) => {
        clearTimeout(timer)
        resolve(payload)
      })
    })
  }

  createChannel(channel: string): EventChannel {
    return new EventChannel(this, channel)
  }
}

export class EventChannel {
  constructor(
    private bus: EventBus,
    private channel: string
  ) {}

  subscribe<T = any>(event: string, handler: EventHandler<T>): () => void {
    return this.bus.subscribe(`${this.channel}:${event}`, handler)
  }

  publish<T = any>(event: string, data: T, metadata?: Partial<EventPayload>): Promise<void> {
    return this.bus.publish(`${this.channel}:${event}`, data, metadata)
  }

  once<T = any>(event: string, handler: EventHandler<T>): void {
    this.bus.once(`${this.channel}:${event}`, handler)
  }

  unsubscribe(event: string, handler?: EventHandler): void {
    this.bus.unsubscribe(`${this.channel}:${event}`, handler)
  }
}

export const eventBus = new EventBus()

export const DomainEvents = {
  USER_CREATED: 'user:created',
  USER_UPDATED: 'user:updated',
  USER_DELETED: 'user:deleted',
  USER_LOGIN: 'user:login',
  USER_LOGOUT: 'user:logout',

  TENANT_CREATED: 'tenant:created',
  TENANT_UPDATED: 'tenant:updated',
  TENANT_DELETED: 'tenant:deleted',

  INVOICE_CREATED: 'invoice:created',
  INVOICE_UPDATED: 'invoice:updated',
  INVOICE_PAID: 'invoice:paid',
  INVOICE_CANCELLED: 'invoice:cancelled',

  ORDER_CREATED: 'order:created',
  ORDER_UPDATED: 'order:updated',
  ORDER_SHIPPED: 'order:shipped',
  ORDER_DELIVERED: 'order:delivered',
  ORDER_CANCELLED: 'order:cancelled',

  PRODUCT_CREATED: 'product:created',
  PRODUCT_UPDATED: 'product:updated',
  PRODUCT_DELETED: 'product:deleted',
  PRODUCT_OUT_OF_STOCK: 'product:out_of_stock',

  PAYMENT_RECEIVED: 'payment:received',
  PAYMENT_FAILED: 'payment:failed',
  PAYMENT_REFUNDED: 'payment:refunded'
}