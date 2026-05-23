import winston from 'winston'
import { AsyncLocalStorage } from 'async_hooks'

const { combine, timestamp, errors, json, printf, colorize } = winston.format

// ── Request Context (via AsyncLocalStorage) ──────────────────────────
// Lets any code in the request chain access requestId, userId, etc.
// without passing them explicitly through every function call.

export interface LogContext {
  requestId?: string
  spanId?: string
  userId?: string
  tenantId?: string
  service?: string
  model?: string
  action?: string
}

const logContextStorage = new AsyncLocalStorage<LogContext>()

/** Run a callback with log context available to all logger calls within it. */
export function withLogContext<T>(context: LogContext, fn: () => T): T {
  return logContextStorage.run(context, fn)
}

/** Get the current log context (from within an async request chain). */
export function getLogContext(): LogContext | undefined {
  return logContextStorage.getStore()
}

// ── Logger Implementation ────────────────────────────────────────────

const SERVICE_NAME = process.env.SERVICE_NAME || process.env.npm_package_name || 'buildlish'

// Dev format: colorized, human-readable with request ID prefix
const devFormat = printf(({ level, message, timestamp, ...metadata }) => {
  const ctx = logContextStorage.getStore()
  let prefix = `${timestamp} [${level}]`
  if (ctx?.requestId) prefix += ` [${ctx.requestId.slice(0, 8)}]`
  if (ctx?.service && ctx.service !== SERVICE_NAME) prefix += ` [${ctx.service}]`

  let msg = `${prefix}: ${message}`
  const { service: _s, ...rest } = metadata
  if (Object.keys(rest).length > 0) {
    msg += ` ${JSON.stringify(rest)}`
  }
  return msg
})

// Production format enricher: injects context fields into every log entry
const contextEnricher = winston.format((info) => {
  const ctx = logContextStorage.getStore()
  if (ctx) {
    if (ctx.requestId) info.requestId = ctx.requestId
    if (ctx.spanId) info.spanId = ctx.spanId
    if (ctx.userId) info.userId = ctx.userId
    if (ctx.tenantId) info.tenantId = ctx.tenantId
    if (ctx.service) info.service = ctx.service
    if (ctx.model) info.model = ctx.model
    if (ctx.action) info.action = ctx.action
  }
  info.service = info.service || SERVICE_NAME
  return info
})

class Logger {
  private logger: winston.Logger

  constructor() {
    const isDevelopment = process.env.NODE_ENV !== 'production'

    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: combine(
        timestamp({ format: isDevelopment ? 'YYYY-MM-DD HH:mm:ss' : undefined }),
        errors({ stack: true }),
        contextEnricher(),
      ),
      defaultMeta: { service: SERVICE_NAME },
      transports: [
        new winston.transports.Console({
          format: isDevelopment
            ? combine(colorize(), devFormat)
            : json()
        })
      ]
    })

    if (process.env.LOG_TO_FILE === 'true') {
      this.logger.add(
        new winston.transports.File({
          filename: 'logs/error.log',
          level: 'error',
          format: json()
        })
      )

      this.logger.add(
        new winston.transports.File({
          filename: 'logs/combined.log',
          format: json()
        })
      )
    }
  }

  info(message: string, meta?: any) {
    this.logger.info(message, meta)
  }

  error(message: string, error?: any) {
    if (error instanceof Error) {
      this.logger.error(message, {
        error: error.message,
        stack: error.stack
      })
    } else {
      this.logger.error(message, error)
    }
    // Broadcast to anyone listening (e.g. the dev Error Debugger SSE stream).
    try {
      emitErrorEvent({
        timestamp: new Date().toISOString(),
        message,
        stack: error instanceof Error ? error.stack : (error?.stack || undefined),
        error: error instanceof Error ? error.message : (typeof error === 'string' ? error : undefined),
        extra: error instanceof Error ? undefined : (typeof error === 'object' ? error : undefined),
      })
    } catch {
      // Never let the error bus break logging.
    }
  }

  warn(message: string, meta?: any) {
    this.logger.warn(message, meta)
  }

  debug(message: string, meta?: any) {
    this.logger.debug(message, meta)
  }

  verbose(message: string, meta?: any) {
    this.logger.verbose(message, meta)
  }

  http(message: string, meta?: any) {
    this.logger.http(message, meta)
  }

  child(meta: any) {
    return this.logger.child(meta)
  }
}

export const logger = new Logger()
export { Logger }

// ── Server-side error bus (for the dev Error Debugger SSE stream) ──

import { EventEmitter } from 'events'

export interface ServerErrorEvent {
  timestamp: string
  message: string
  error?: string
  stack?: string
  source?: { file?: string; line?: number; column?: number }
  sql?: { query?: string; params?: any[]; code?: string }
  request?: { method?: string; url?: string }
  extra?: any
}

const errorEmitter = new EventEmitter()
errorEmitter.setMaxListeners(0)

function emitErrorEvent(event: ServerErrorEvent): void {
  errorEmitter.emit('error', event)
}

/**
 * Subscribe to every logger.error() call across the process. Returns
 * an unsubscribe function. Use for live dev tooling (the Error Debugger
 * SSE stream), audit pipelines, or test assertions — NOT as a primary
 * error-handling channel.
 */
export function onServerError(handler: (event: ServerErrorEvent) => void): () => void {
  errorEmitter.on('error', handler)
  return () => errorEmitter.off('error', handler)
}

/**
 * Manually push an entry to the server error bus (e.g. from an Express
 * error middleware that captured request context the logger didn't see).
 */
export function reportServerError(event: ServerErrorEvent): void {
  emitErrorEvent(event)
}
