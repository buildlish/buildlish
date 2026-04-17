import { Request, Response, NextFunction } from 'express'
import { logger } from '../../logger'

const isDebug = process.env.NODE_ENV === 'development' || process.env.BUILDLISH_DEBUG === 'true'

/**
 * Centralized error handler for API routes.
 * Maps error types to HTTP status codes and structured JSON responses.
 */
export function apiErrorHandler(
  error: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = error.statusCode || 500
  const message = error.message || 'Internal server error'
  const code = error.code || 'INTERNAL_ERROR'

  if (statusCode >= 500) {
    logger.error('API Error:', error)
  } else {
    logger.warn(`API ${statusCode}:`, message)
  }

  const response: Record<string, any> = {
    success: false,
    error: message,
    code,
  }

  if (error.details) {
    response.details = error.details
  }

  if (isDebug && statusCode >= 500) {
    response.stack = error.stack
  }

  res.status(statusCode).json(response)
}

/**
 * Wraps an async route handler to catch errors and pass them to apiErrorHandler.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}
