import { Request, Response, Router } from 'express'
import { db } from '@buildlish/core'

const router: Router = Router()

/**
 * Surfaces API — discovery for the frontend.
 *
 * Surfaces are routing-and-override bundles (login screen, onboarding
 * wizard, shell, brand, auth provider). See modules/base/models/Surface.model.ts
 * for the schema and resolution semantics.
 *
 * Routes:
 *   GET /api/surfaces                  — list all active surfaces
 *   GET /api/surfaces/resolve          — return the surface that should
 *                                        handle a given (host, path)
 *
 * Both endpoints are public — they're needed before login.
 */

interface SurfaceRow {
  id: string
  key: string
  label: string
  description: string | null
  host: string | null
  pathprefix: string | null
  isdefault: boolean
  logincomponentid: string | null
  onboardingcomponentid: string | null
  shellcomponentid: string | null
  loadercomponentid: string | null
  errorcomponentid: string | null
  brandthemeid: string | null
  authconfig: any | null
  allowedmenupatterns: any | null
  allowedpersonas: any | null
  companyid: string | null
  status: string
  metadata: any | null
}

interface PublicSurface {
  id: string
  key: string
  label: string
  description: string | null
  host: string | null
  pathPrefix: string | null
  isDefault: boolean
  loginComponentId: string | null
  onboardingComponentId: string | null
  shellComponentId: string | null
  loaderComponentId: string | null
  errorComponentId: string | null
  brandThemeId: string | null
  authConfig: any
  allowedMenuPatterns: any
  allowedPersonas: any
  companyId: string | null
  status: string
  metadata: any
}

function publicShape(row: SurfaceRow): PublicSurface {
  return {
    id: row.id,
    key: row.key,
    label: row.label,
    description: row.description,
    host: row.host,
    pathPrefix: row.pathprefix,
    isDefault: row.isdefault,
    loginComponentId: row.logincomponentid,
    onboardingComponentId: row.onboardingcomponentid,
    shellComponentId: row.shellcomponentid,
    loaderComponentId: row.loadercomponentid,
    errorComponentId: row.errorcomponentid,
    brandThemeId: row.brandthemeid,
    authConfig: row.authconfig,
    allowedMenuPatterns: row.allowedmenupatterns,
    allowedPersonas: row.allowedpersonas,
    companyId: row.companyid,
    status: row.status,
    metadata: row.metadata,
  }
}

/**
 * Hardcoded fallback used when the surfaces table doesn't exist yet
 * (fresh install, DB down) or no rows are configured. Mirrors the
 * "default Buildlish admin" surface so the frontend boots cleanly.
 */
const FALLBACK_DEFAULT: PublicSurface = {
  id: 'default',
  key: 'default',
  label: 'Default',
  description: null,
  host: null,
  pathPrefix: null,
  isDefault: true,
  loginComponentId: null,        // → ComponentRegistry "app.login"
  onboardingComponentId: null,   // → ComponentRegistry "app.setup"
  shellComponentId: null,        // → PersonaAwareShell
  loaderComponentId: null,       // → ComponentRegistry "app.loader"
  errorComponentId: null,
  brandThemeId: null,            // → BrandContext picks active CompanyTheme
  authConfig: { provider: 'local', allowSignup: false, requireMfa: false },
  allowedMenuPatterns: null,
  allowedPersonas: null,
  companyId: null,
  status: 'active',
  metadata: null,
}

router.get('/', async (_req: Request, res: Response) => {
  try {
    const result = await db.query<SurfaceRow>(`
      SELECT * FROM surfaces
      WHERE status = 'active' AND deleted_at IS NULL
      ORDER BY isdefault DESC, label ASC
    `)
    const rows = result.rows.map(publicShape)
    if (rows.length === 0) {
      return res.json({ success: true, data: [FALLBACK_DEFAULT] })
    }
    return res.json({ success: true, data: rows })
  } catch {
    // Table missing / DB down — boot-safe fallback.
    return res.json({ success: true, data: [FALLBACK_DEFAULT] })
  }
})

/**
 * Resolve which surface should handle a given (host, path).
 *
 * Match order (first hit wins):
 *   1. host exact match
 *   2. pathPrefix that the path starts with — longest prefix wins
 *   3. isDefault = true
 *   4. FALLBACK_DEFAULT
 *
 * Inputs come from the caller's window.location so the frontend can
 * resolve before any module code runs. Pass via query string:
 *   /api/surfaces/resolve?host=portal.acme.com&path=/orders
 */
router.get('/resolve', async (req: Request, res: Response) => {
  const host = String(req.query.host || '').toLowerCase().trim()
  const path = String(req.query.path || '/').trim() || '/'

  try {
    const result = await db.query<SurfaceRow>(`
      SELECT * FROM surfaces
      WHERE status = 'active' AND deleted_at IS NULL
    `)
    const all = result.rows.map(publicShape)

    // 1. host exact match
    if (host) {
      const byHost = all.find((s) => s.host && s.host.toLowerCase() === host)
      if (byHost) return res.json({ success: true, data: byHost })
    }

    // 2. longest pathPrefix that the request path starts with
    const prefixMatches = all
      .filter((s) => s.pathPrefix && path.startsWith(s.pathPrefix))
      .sort((a, b) => (b.pathPrefix?.length || 0) - (a.pathPrefix?.length || 0))
    if (prefixMatches[0]) return res.json({ success: true, data: prefixMatches[0] })

    // 3. explicit default
    const byDefault = all.find((s) => s.isDefault)
    if (byDefault) return res.json({ success: true, data: byDefault })

    // 4. fallback
    return res.json({ success: true, data: FALLBACK_DEFAULT })
  } catch {
    return res.json({ success: true, data: FALLBACK_DEFAULT })
  }
})

export default router
