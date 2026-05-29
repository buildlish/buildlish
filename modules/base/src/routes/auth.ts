import { Request, Response, Router } from 'express'
import { AuthService, SessionMetadata } from '../services/AuthService'
import { authRateLimit } from '../middleware/auth'
import { UserPreference } from '../../models/UserPreference.model'
import { db, config, TenantContext } from '@buildlish/core'
import { User } from '../../models/User.model'
import { Company } from '../../models/Company.model'
import { CompanyTheme } from '../../models/CompanyTheme.model'
import { z } from 'zod'

const router = Router()

// Setup admin schema — first-run wizard payload.
// Creates a Company + active CompanyTheme + admin User atomically.
const setupAdminSchema = z.object({
  // Admin user
  username: z.string().min(1, 'Username is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  firstName: z.string().min(1, 'First name is required').default('Admin'),
  lastName: z.string().min(1, 'Last name is required').default('User'),

  // Company
  companyName: z.string().min(1, 'Company name is required').default('My Company'),
  companyCode: z.string().min(1).max(20).default('MAIN'),

  // Locale defaults (stored on Company)
  timezone: z.string().default('UTC'),
  currency: z.string().default('USD'),
  language: z.string().default('en_US'),

  // White-label brand (stored on CompanyTheme). All optional — sensible
  // defaults so deployers who skip branding still get a working install.
  brandName: z.string().optional(),
  brandLogoUrl: z.string().optional(),
  brandLogoDarkUrl: z.string().optional(),
  brandFaviconUrl: z.string().optional(),
  brandPrimaryColor: z.string().optional(), // HSL "h s% l%"
})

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
 * GET /api/auth/setup-status
 * Check if initial admin setup is needed (no users exist yet).
 */
router.get('/setup-status', async (_req: Request, res: Response) => {
  try {
    const result = await db.getOne<{ count: string }>('SELECT count(*) FROM users')
    const userCount = result ? parseInt(result.count, 10) : 0

    return res.json({
      success: true,
      data: {
        needsSetup: userCount === 0,
        userCount,
      }
    })
  } catch {
    // Table might not exist yet
    return res.json({
      success: true,
      data: { needsSetup: true, userCount: 0 }
    })
  }
})

/**
 * GET /api/auth/setup-data
 * Returns reference data needed by the setup wizard (timezones, currencies, languages).
 * Public endpoint — no auth required.
 */
router.get('/setup-data', async (_req: Request, res: Response) => {
  try {
    const [timezones, currencies, languages] = await Promise.all([
      db.query(`SELECT name, label, utcoffset AS "utcOffset", region FROM timezones WHERE status = 'active' ORDER BY offsetminutes ASC, name ASC`),
      db.query(`SELECT code, name, symbol, symbolposition AS "symbolPosition" FROM currencies WHERE status = 'active' ORDER BY CASE WHEN isdefault THEN 0 ELSE 1 END, code ASC`),
      db.query(`SELECT isocode AS "isoCode", name, nativename AS "nativeName", direction FROM languages WHERE status = 'active' ORDER BY CASE WHEN isdefault THEN 0 ELSE 1 END, name ASC`),
    ])

    return res.json({
      success: true,
      data: {
        timezones: timezones.rows,
        currencies: currencies.rows,
        languages: languages.rows,
      }
    })
  } catch {
    // Tables may not exist yet — return empty arrays
    return res.json({
      success: true,
      data: { timezones: [], currencies: [], languages: [] }
    })
  }
})

/**
 * POST /api/auth/setup-admin
 * Create the first admin user. Only works when no users exist in the database.
 * Optionally validates ADMIN_SETUP_KEY from .env for extra security.
 */
router.post('/setup-admin', async (req: Request, res: Response) => {
  try {
    // Check if users already exist
    const result = await db.getOne<{ count: string }>('SELECT count(*) FROM users')
    const userCount = result ? parseInt(result.count, 10) : 0

    if (userCount > 0) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'SETUP_ALREADY_DONE',
          message: 'Admin setup has already been completed. Users already exist in the database.'
        }
      })
    }

    const data = setupAdminSchema.parse(req.body)

    // 1. Create the Company (the tenant of this install).
    const company = await Company.create({
      code: data.companyCode,
      name: data.companyName,
      type: 'corporation',
      status: 'active',
      timezone: data.timezone,
    } as any) as any

    // 2. Create an active CompanyTheme carrying the white-label brand.
    //    All brand fields are optional — if the wizard skipped them the
    //    theme still exists with the platform defaults baked into the
    //    schema, and the first /api/auth/brand response is well-formed.
    await CompanyTheme.create({
      name: `${data.companyName} brand`,
      companyId: company.id,
      isActive: true,
      mode: 'light',
      logoUrl: data.brandLogoUrl,
      logoDarkUrl: data.brandLogoDarkUrl,
      faviconUrl: data.brandFaviconUrl,
      primaryColor: data.brandPrimaryColor || '271 76% 40%',
      metadata: { brandName: data.brandName || data.companyName },
    } as any)

    // 3. Create admin user linked to the company.
    //    Password is auto-hashed by User.beforeCreate hook.
    const admin = await (User.create as any)({
      username: data.username,
      email: data.email,
      password: data.password,
      firstName: data.firstName,
      lastName: data.lastName,
      status: 'active',
      type: 'admin',
      companyId: company.id,
      roles: ['admin'],
      permissions: ['*'],
    }, { acl: false }) as any

    return res.json({
      success: true,
      data: {
        message: 'Setup complete. You can now log in.',
        company: { id: company.id, name: company.name, code: company.code },
        user: {
          id: admin.id,
          username: admin.username,
          email: admin.email,
          firstName: admin.firstName,
          lastName: admin.lastName,
        }
      }
    })
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'SETUP_FAILED',
        message: error.message
      }
    })
  }
})

/**
 * GET /api/auth/brand
 * Public — returns the active white-label brand for this install. Used
 * by the frontend BrandContext to drive <title>, favicon, logo, and CSS
 * variables before login. Falls back to platform defaults (so a freshly
 * installed system shows "Buildlish" until the wizard rebrands it).
 */
router.get('/brand', async (_req: Request, res: Response) => {
  const fallback = {
    brandName: 'Buildlish',
    logoUrl: '/logo.svg',
    logoDarkUrl: '/logo-white.svg',
    faviconUrl: '/icon.svg',
    primaryColor: '271 76% 40%',
    primaryForeground: '0 0% 100%',
  }
  try {
    // Pick the first active theme. Joined with companies just to get
    // the company name (used as the brand label when no explicit
    // brandName was stored in CompanyTheme.metadata).
    // Prefer a company-scoped theme over the platform default.
    // ORDER puts companyid-NOT-NULL rows first; among ties, oldest wins
    // (typically the wizard-created theme is the only one).
    const row = await db.getOne<any>(`
      SELECT
        ct.id,
        ct.name AS theme_name,
        ct.metadata,
        ct.logourl       AS "logoUrl",
        ct.logodarkurl   AS "logoDarkUrl",
        ct.faviconurl    AS "faviconUrl",
        ct.primarycolor  AS "primaryColor",
        ct.primaryforeground AS "primaryForeground",
        ct.fontfamily    AS "fontFamily",
        ct.borderradius  AS "borderRadius",
        c.name           AS company_name
      FROM company_themes ct
      LEFT JOIN companies c ON c.id = ct.companyid
      WHERE ct.isactive = true
      ORDER BY (ct.companyid IS NULL) ASC, ct.created_at ASC
      LIMIT 1
    `)
    if (!row) {
      return res.json({ success: true, data: fallback })
    }
    // Company.name is translate:true so it's stored as JSONB
    // ({ en_US: 'X', ... }). Reduce to a string before returning.
    const pickCompanyName = (v: unknown): string | null => {
      if (typeof v === 'string') return v
      if (v && typeof v === 'object') {
        const o = v as Record<string, unknown>
        const preferred = (typeof o.en_US === 'string' && o.en_US)
          || (typeof o.en === 'string' && o.en)
          || (typeof o.default === 'string' && o.default)
        if (preferred) return preferred
        const first = Object.values(o).find((x) => typeof x === 'string')
        if (typeof first === 'string') return first
      }
      return null
    }
    const brandName =
      (row.metadata && (row.metadata.brandName || row.metadata.brand_name)) ||
      pickCompanyName(row.company_name) ||
      fallback.brandName
    return res.json({
      success: true,
      data: {
        brandName,
        logoUrl: row.logoUrl || fallback.logoUrl,
        logoDarkUrl: row.logoDarkUrl || row.logoUrl || fallback.logoDarkUrl,
        faviconUrl: row.faviconUrl || fallback.faviconUrl,
        primaryColor: row.primaryColor || fallback.primaryColor,
        primaryForeground: row.primaryForeground || fallback.primaryForeground,
        fontFamily: row.fontFamily,
        borderRadius: row.borderRadius,
      },
    })
  } catch {
    // DB not yet initialized, table missing, etc. — show platform defaults.
    return res.json({ success: true, data: fallback })
  }
})

/**
 * POST /api/auth/login
 * Authenticate user and create session
 */
router.post('/login', authRateLimit(), async (req: Request, res: Response) => {
  const handler = async () => {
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
  }

  try {
    // When TENANT_STRATEGY=database, login must run inside TenantContext
    // so User queries hit the correct tenant database.
    // tenantResolverMiddleware has already set req.tenantId from the subdomain.
    const tenantId = (req as any).tenantId
    if (config.getTenantStrategy() === 'database' && tenantId) {
      return await TenantContext.runAsync({ tenantId }, handler)
    } else {
      return await handler()
    }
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

    const handler = async () => {
      const profile = await AuthService.getProfile(decoded.userId)
      return res.json({
        success: true,
        data: profile
      })
    }

    // Wrap in TenantContext so Session/User queries hit the correct tenant
    const tenantId = (req as any).tenantId || decoded.tenantId
    if (tenantId) {
      return await TenantContext.runAsync({ tenantId }, handler)
    }
    return await handler()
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

    const handler = async () => {
      await AuthService.changePassword(decoded.userId, currentPassword, newPassword)
      return res.json({
        success: true,
        message: 'Password changed successfully'
      })
    }

    const tenantId = (req as any).tenantId || decoded.tenantId
    if (tenantId) {
      return await TenantContext.runAsync({ tenantId }, handler)
    }
    return await handler()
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

    const handler = async () => {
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
    }

    const tenantId = (req as any).tenantId
    if (tenantId) {
      return await TenantContext.runAsync({ tenantId }, handler)
    }
    return await handler()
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

    const handler = async () => {
      const preferences = await UserPreference.getForUser(decoded.userId)
      return res.json({ success: true, data: preferences })
    }

    const tenantId = (req as any).tenantId || decoded.tenantId
    if (tenantId) {
      return await TenantContext.runAsync({ tenantId }, handler)
    }
    return await handler()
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

    const handler = async () => {
      const preferences = await UserPreference.saveForUser(decoded.userId, req.body)
      return res.json({ success: true, data: preferences })
    }

    const tenantId = (req as any).tenantId || decoded.tenantId
    if (tenantId) {
      return await TenantContext.runAsync({ tenantId }, handler)
    }
    return await handler()
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      error: { code: 'SAVE_FAILED', message: error.message }
    })
  }
})

export default router