import { Request, Response, NextFunction } from 'express'
import { auth, TokenPayload } from '../auth'
import { TenantContext } from '../database/tenant'
import { logger } from '../logger'
import { config } from '../config'
import { z } from 'zod'
import { Validator } from '../validation'

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload
  tenantId?: string
  sessionId?: string
}

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req)

    if (!token) {
      res.status(401).json({ error: 'No token provided' })
      return
    }

    const payload = auth.verifyToken(token)
    req.user = payload
    req.tenantId = payload.tenantId

    TenantContext.run(
      {
        tenantId: payload.tenantId,
        userId: payload.userId,
        permissions: payload.permissions,
        companyId: payload.companyId || (payload as any).metadata?.companyId,
        departmentId: (payload as any).metadata?.departmentId,
        branchId: (payload as any).metadata?.branchId,
        personaCode: payload.personaCode,
        personaShellCode: payload.personaShellCode,
      },
      () => next()
    )
  } catch (error) {
    logger.error('Authentication failed', error)
    res.status(401).json({ error: 'Invalid token' })
  }
}

export const requirePermission = (permission: string) => {
  return async (
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (!auth.hasPermission(permission)) {
      res.status(403).json({ error: `Missing permission: ${permission}` })
      return
    }
    next()
  }
}

export const requirePermissions = (permissions: string[]) => {
  return async (
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    for (const permission of permissions) {
      if (!auth.hasPermission(permission)) {
        res.status(403).json({ error: `Missing permission: ${permission}` })
        return
      }
    }
    next()
  }
}

export const requireAnyPermission = (permissions: string[]) => {
  return async (
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (!auth.hasAnyPermission(permissions)) {
      res.status(403).json({
        error: `Missing one of required permissions: ${permissions.join(', ')}`
      })
      return
    }
    next()
  }
}

export const validate = <T>(schema: z.ZodSchema<T>) => {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const result = Validator.validate(schema, req.body)

    if (!result.success) {
      res.status(400).json({
        error: 'Validation failed',
        errors: result.errors
      })
      return
    }

    req.body = result.data
    next()
  }
}

export const validateQuery = <T>(schema: z.ZodSchema<T>) => {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const result = Validator.validate(schema, req.query)

    if (!result.success) {
      res.status(400).json({
        error: 'Query validation failed',
        errors: result.errors
      })
      return
    }

    req.query = result.data as any
    next()
  }
}

export const validateParams = <T>(schema: z.ZodSchema<T>) => {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const result = Validator.validate(schema, req.params)

    if (!result.success) {
      res.status(400).json({
        error: 'Params validation failed',
        errors: result.errors
      })
      return
    }

    req.params = result.data as any
    next()
  }
}

export const rateLimit = (options: {
  windowMs?: number
  maxRequests?: number
  keyGenerator?: (req: Request) => string
}) => {
  const {
    windowMs = config.get('RATE_LIMIT_WINDOW') * 1000,
    maxRequests = config.get('RATE_LIMIT_MAX_REQUESTS'),
    keyGenerator = (req) => req.ip || 'unknown'
  } = options

  const requests = new Map<string, { count: number; resetTime: number }>()

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const key = keyGenerator(req)
    const now = Date.now()

    let record = requests.get(key)

    if (!record || now > record.resetTime) {
      record = {
        count: 0,
        resetTime: now + windowMs
      }
      requests.set(key, record)
    }

    record.count++

    if (record.count > maxRequests) {
      res.status(429).json({
        error: 'Too many requests',
        retryAfter: Math.ceil((record.resetTime - now) / 1000)
      })
      return
    }

    res.setHeader('X-RateLimit-Limit', maxRequests.toString())
    res.setHeader('X-RateLimit-Remaining', (maxRequests - record.count).toString())
    res.setHeader('X-RateLimit-Reset', new Date(record.resetTime).toISOString())

    next()
  }
}

export const cors = (options: {
  origin?: string | string[] | ((origin: string) => boolean)
  methods?: string[]
  headers?: string[]
  credentials?: boolean
} = {}) => {
  const {
    origin = '*',
    methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    headers = ['Content-Type', 'Authorization'],
    credentials = true
  } = options

  return (req: Request, res: Response, next: NextFunction): void => {
    const requestOrigin = req.headers.origin || ''

    if (typeof origin === 'function') {
      if (origin(requestOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', requestOrigin)
      }
    } else if (Array.isArray(origin)) {
      if (origin.includes(requestOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', requestOrigin)
      }
    } else {
      res.setHeader('Access-Control-Allow-Origin', origin)
    }

    res.setHeader('Access-Control-Allow-Methods', methods.join(', '))
    res.setHeader('Access-Control-Allow-Headers', headers.join(', '))

    if (credentials) {
      res.setHeader('Access-Control-Allow-Credentials', 'true')
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end()
      return
    }

    next()
  }
}

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  // Express requires 4 params for error handlers
  _next: NextFunction
): void => {
  logger.error('Request error', err)

  const statusCode = (err as any).statusCode || 500
  const message = config.isProduction()
    ? 'Internal server error'
    : err.message

  res.status(statusCode).json({
    error: message,
    ...(config.isDevelopment() && { stack: err.stack })
  })
}

export const notFound = (
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  res.status(404).json({
    error: 'Route not found',
    path: req.path,
    method: req.method
  })
}

export const requestLogger = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const start = Date.now()

  res.on('finish', () => {
    const duration = Date.now() - start

    logger.info('Request completed', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.headers['user-agent']
    })
  })

  next()
}

export const extractToken = (req: Request): string | null => {
  const authHeader = req.headers.authorization

  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7)
  }

  return req.cookies?.token || null
}

export const sanitize = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const sanitizeValue = (value: any): any => {
    if (typeof value === 'string') {
      return value.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    }
    if (Array.isArray(value)) {
      return value.map(sanitizeValue)
    }
    if (typeof value === 'object' && value !== null) {
      const sanitized: any = {}
      for (const key in value) {
        sanitized[key] = sanitizeValue(value[key])
      }
      return sanitized
    }
    return value
  }

  req.body = sanitizeValue(req.body)
  req.query = sanitizeValue(req.query)
  req.params = sanitizeValue(req.params)

  next()
}

export const compression = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const acceptEncoding = req.headers['accept-encoding'] || ''

  if (acceptEncoding.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip')
  }

  next()
}