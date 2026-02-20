import { Request, Response, Router } from 'express'
import { AuthService, SessionMetadata } from '../services/AuthService'
import { authRateLimit, logAuthAttempt } from '../middleware/auth'
import { UserPreference } from '../../models/UserPreference.model'
import { z } from 'zod'

const router = Router()

// Apply rate limiting and logging to all auth routes
router.use(authRateLimit())
router.use(logAuthAttempt)

// Login schema validation
const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional()
})

// Change password schema
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters')
})

/**
 * POST /api/auth/login
 * Authenticate user and create session
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password, rememberMe } = loginSchema.parse(req.body)

    const sessionMetadata: SessionMetadata = {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      device: req.get('X-Device-Name'),
      browser: req.get('X-Browser-Name')
    }

    const result = await AuthService.login(
      { username, password, rememberMe },
      sessionMetadata
    )

    // Load user preferences
    const preferences = await UserPreference.getForUser(result.user.id)

    return res.json({
      success: true,
      data: {
        user: result.user,
        token: result.token,
        refreshToken: result.refreshToken,
        preferences
      }
    })
  } catch (error: any) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'AUTHENTICATION_FAILED',
        message: error.message
      }
    })
  }
})

/**
 * POST /api/auth/logout
 * Revoke session and logout user
 */
router.post('/logout', async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')

    if (token) {
      await AuthService.logout(token)
    }

    return res.json({
      success: true,
      message: 'Logged out successfully'
    })
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'LOGOUT_FAILED',
        message: error.message
      }
    })
  }
})

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token
 */
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'REFRESH_TOKEN_REQUIRED',
          message: 'Refresh token is required'
        }
      })
    }

    const result = await AuthService.refreshToken(refreshToken)

    return res.json({
      success: true,
      data: result
    })
  } catch (error: any) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'TOKEN_REFRESH_FAILED',
        message: error.message
      }
    })
  }
})

/**
 * GET /api/auth/profile
 * Get current user profile
 */
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')

    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'TOKEN_REQUIRED',
          message: 'Authorization token is required'
        }
      })
    }

    const decoded = await AuthService.verifyToken(token)
    const profile = await AuthService.getProfile(decoded.userId)

    return res.json({
      success: true,
      data: profile
    })
  } catch (error: any) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: error.message
      }
    })
  }
})

/**
 * PUT /api/auth/password
 * Change user password
 */
router.put('/password', async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')

    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'TOKEN_REQUIRED',
          message: 'Authorization token is required'
        }
      })
    }

    const decoded = await AuthService.verifyToken(token)
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body)

    await AuthService.changePassword(decoded.userId, currentPassword, newPassword)

    return res.json({
      success: true,
      message: 'Password changed successfully'
    })
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'PASSWORD_CHANGE_FAILED',
        message: error.message
      }
    })
  }
})

/**
 * POST /api/auth/verify
 * Verify token validity
 */
router.post('/verify', async (req: Request, res: Response) => {
  try {
    const { token } = req.body

    if (!token) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'TOKEN_REQUIRED',
          message: 'Token is required'
        }
      })
    }

    const decoded = await AuthService.verifyToken(token)

    return res.json({
      success: true,
      data: {
        valid: true,
        user: {
          id: decoded.userId,
          username: decoded.username,
          email: decoded.email,
          companyId: decoded.companyId,
          roles: decoded.roles,
          permissions: decoded.permissions
        }
      }
    })
  } catch (error: any) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: error.message
      }
    })
  }
})

/**
 * GET /api/auth/preferences
 * Get current user's UI preferences
 */
router.get('/preferences', async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')

    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 'TOKEN_REQUIRED', message: 'Authorization token is required' }
      })
    }

    const decoded = await AuthService.verifyToken(token)
    const preferences = await UserPreference.getForUser(decoded.userId)

    return res.json({ success: true, data: preferences })
  } catch (error: any) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: error.message }
    })
  }
})

/**
 * PUT /api/auth/preferences
 * Save current user's UI preferences
 */
router.put('/preferences', async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')

    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 'TOKEN_REQUIRED', message: 'Authorization token is required' }
      })
    }

    const decoded = await AuthService.verifyToken(token)
    const preferences = await UserPreference.saveForUser(decoded.userId, req.body)

    return res.json({ success: true, data: preferences })
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      error: { code: 'SAVE_FAILED', message: error.message }
    })
  }
})

export default router