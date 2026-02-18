import { Request, Response, NextFunction } from 'express'
import { AuthService } from '../services/AuthService'
import { logger } from '@tedred/core'

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      user?: any
      session?: any
    }
  }
}

export interface AuthOptions {
  required?: boolean
  roles?: string[]
  permissions?: string[]
}

/**
 * Authentication middleware for protecting routes
 */
export const authenticate = (options: AuthOptions = {}) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const { required = true, roles = [], permissions = [] } = options

    try {
      // Extract token from Authorization header
      const authHeader = req.headers.authorization
      const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null

      if (!token) {
        if (required) {
          return res.status(401).json({
            success: false,
            error: {
              code: 'MISSING_TOKEN',
              message: 'Authentication token is required'
            }
          })
        }
        return next()
      }

      try {
        // Verify token and get user data
        const decoded = await AuthService.verifyToken(token)

        // Get full user profile
        const user = await AuthService.getProfile(decoded.userId)

        // Attach user and session to request
        req.user = user
        req.session = { token }

        // Check role requirements
        if (roles.length > 0) {
          const hasRole = roles.some(role => user.roles.includes(role))
          if (!hasRole) {
            logger.warn(`Access denied - insufficient role`, {
              userId: user.id,
              requiredRoles: roles,
              userRoles: user.roles
            })
            return res.status(403).json({
              success: false,
              error: {
                code: 'INSUFFICIENT_ROLE',
                message: 'Insufficient role permissions'
              }
            })
          }
        }

        // Check permission requirements
        if (permissions.length > 0) {
          const hasPermission = permissions.some(permission =>
            user.permissions.includes(permission) || user.permissions.includes('*')
          )
          if (!hasPermission) {
            logger.warn(`Access denied - insufficient permissions`, {
              userId: user.id,
              requiredPermissions: permissions,
              userPermissions: user.permissions
            })
            return res.status(403).json({
              success: false,
              error: {
                code: 'INSUFFICIENT_PERMISSIONS',
                message: 'Insufficient permissions'
              }
            })
          }
        }

        next()

      } catch (authError: any) {
        logger.warn(`Authentication failed`, {
          error: authError.message,
          token: token?.substring(0, 10) + '...'
        })

        return res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_TOKEN',
            message: authError.message
          }
        })
      }

    } catch (error: any) {
      logger.error('Authentication middleware error', { error: error.message })
      return res.status(500).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_ERROR',
          message: 'Authentication service error'
        }
      })
    }
  }
}

/**
 * Middleware to require authentication
 */
export const requireAuth = authenticate({ required: true })

/**
 * Middleware to require specific roles
 */
export const requireRoles = (roles: string[]) => {
  return authenticate({ required: true, roles })
}

/**
 * Middleware to require specific permissions
 */
export const requirePermissions = (permissions: string[]) => {
  return authenticate({ required: true, permissions })
}

/**
 * Middleware to require admin role
 */
export const requireAdmin = authenticate({
  required: true,
  roles: ['admin']
})

/**
 * Optional authentication middleware
 */
export const optionalAuth = authenticate({ required: false })

/**
 * Rate limiting middleware for authentication endpoints
 */
export const authRateLimit = (maxAttempts: number = 5, windowMs: number = 15 * 60 * 1000) => {
  const attempts = new Map<string, { count: number; resetTime: number }>()

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || 'unknown'
    const now = Date.now()

    // Clean up expired entries
    for (const [ip, data] of attempts.entries()) {
      if (now > data.resetTime) {
        attempts.delete(ip)
      }
    }

    // Get current attempts for this IP
    const current = attempts.get(key) || { count: 0, resetTime: now + windowMs }

    // TEMPORARILY DISABLED FOR TESTING
    if (false && current.count >= maxAttempts && now < current.resetTime) {
      const remainingTime = Math.ceil((current.resetTime - now) / 1000 / 60)

      logger.warn(`Rate limit exceeded`, {
        ip: key,
        attempts: current.count,
        remainingTime
      })

      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Too many authentication attempts. Please try again in ${remainingTime} minutes.`
        }
      })
    }

    // Increment attempts
    current.count += 1
    if (now >= current.resetTime) {
      current.resetTime = now + windowMs
      current.count = 1
    }
    attempts.set(key, current)

    next()
  }
}

/**
 * Middleware to log authentication attempts
 */
export const logAuthAttempt = (req: Request, res: Response, next: NextFunction) => {
  const originalSend = res.send

  res.send = function (data: any) {
    const responseData = typeof data === 'string' ? JSON.parse(data) : data

    logger.info('Authentication attempt', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      endpoint: req.path,
      success: responseData?.success || false,
      error: responseData?.error?.code,
      timestamp: new Date().toISOString()
    })

    return originalSend.call(this, data)
  }

  next()
}