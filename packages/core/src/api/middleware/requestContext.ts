import { Request, Response, NextFunction } from 'express'
import { randomUUID } from 'crypto'
import { withLogContext } from '../../logger'

/**
 * Middleware that:
 * 1. Generates or reads X-Request-Id header for distributed tracing
 * 2. Generates X-Span-Id for this specific service hop
 * 3. Wraps the entire request in withLogContext so every logger call
 *    within this request automatically includes requestId, spanId, userId
 * 4. Sets response headers for tracing
 *
 * In production, every JSON log line will include:
 *   {"level":"info","message":"...","requestId":"abc-123","spanId":"def-456","service":"buildlish"}
 *
 * This makes it trivial to search for all logs related to a single request
 * across multiple microservices in Kibana/Loki/Datadog.
 */
export function requestContextMiddleware(serviceName?: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const requestId = (req.headers['x-request-id'] as string) || randomUUID()
    const spanId = randomUUID().slice(0, 8)

    // Set on response so clients and downstream services can correlate
    res.setHeader('X-Request-Id', requestId)
    res.setHeader('X-Span-Id', spanId)

    // Extract user info from auth (may be set by apiAuth middleware later)
    const userId = (req as any).user?.userId
    const tenantId = (req as any).tenantId

    withLogContext(
      {
        requestId,
        spanId,
        userId,
        tenantId,
        service: serviceName,
      },
      () => next()
    )
  }
}
