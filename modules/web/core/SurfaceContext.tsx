/**
 * SurfaceContext — the active "experience" for the current visitor.
 *
 * A Surface is a route/host-keyed bundle of overrides (see
 * modules/base/models/Surface.model.ts). The visitor lands on
 * `portal.acme.com/orders` and the gateway tells us: this is the
 * `portal` surface — use its login screen, its onboarding wizard,
 * its shell, its brand, its auth provider, its allowed menus.
 *
 * SurfaceProvider resolves the active surface once on mount by
 * posting (host, path) to /api/surfaces/resolve. The resolved value
 * flows through useSurface() and — crucially — through every
 * ComponentRegistry.resolve() call AppRouter makes, so modules can
 * register surface-scoped overrides without touching the routing
 * layer:
 *
 *     ComponentRegistry.register('app.login:surface:portal', PortalLogin)
 *
 * If /api/surfaces/resolve fails (gateway in degraded mode, no
 * surfaces seeded yet) we fall back to a built-in "default" surface
 * so the app still boots — same shape as the server's fallback.
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'

export interface Surface {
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
  authConfig: { provider?: string; allowSignup?: boolean; requireMfa?: boolean; [k: string]: any } | null
  allowedMenuPatterns: string[] | null
  allowedPersonas: string[] | null
  companyId: string | null
  status: string
  metadata: Record<string, any> | null
}

const FALLBACK: Surface = {
  id: 'default',
  key: 'default',
  label: 'Default',
  description: null,
  host: null,
  pathPrefix: null,
  isDefault: true,
  loginComponentId: null,
  onboardingComponentId: null,
  shellComponentId: null,
  loaderComponentId: null,
  errorComponentId: null,
  brandThemeId: null,
  authConfig: { provider: 'local', allowSignup: false, requireMfa: false },
  allowedMenuPatterns: null,
  allowedPersonas: null,
  companyId: null,
  status: 'active',
  metadata: null,
}

interface SurfaceContextValue {
  surface: Surface
  /** All surfaces visible to the current visitor. Populated lazily —
   *  call list() to fetch. Useful for switchers / admin tooling. */
  list: () => Promise<Surface[]>
  /** Re-resolve from window.location. Call after the user navigates
   *  between surface roots (e.g. /admin → /portal). */
  refresh: () => Promise<void>
  /** True until the first /api/surfaces/resolve call returns. */
  isLoading: boolean
}

const SurfaceCtx = createContext<SurfaceContextValue | null>(null)

export const SurfaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [surface, setSurface] = useState<Surface>(FALLBACK)
  const [isLoading, setIsLoading] = useState(true)

  const resolve = React.useCallback(async () => {
    if (typeof window === 'undefined') return
    setIsLoading(true)
    try {
      const host = window.location.host
      const path = window.location.pathname || '/'
      const url = `/api/surfaces/resolve?host=${encodeURIComponent(host)}&path=${encodeURIComponent(path)}`
      const res = await fetch(url)
      if (res.ok) {
        const json = await res.json()
        if (json?.data) {
          setSurface({ ...FALLBACK, ...json.data })
          return
        }
      }
    } catch {
      // Gateway degraded / no /api/surfaces yet — keep fallback.
    } finally {
      setIsLoading(false)
    }
  }, [])

  const list = React.useCallback(async (): Promise<Surface[]> => {
    try {
      const res = await fetch('/api/surfaces')
      if (res.ok) {
        const json = await res.json()
        if (Array.isArray(json?.data)) return json.data.map((s: Surface) => ({ ...FALLBACK, ...s }))
      }
    } catch {
      // Swallow — caller can show "no surfaces available".
    }
    return [FALLBACK]
  }, [])

  useEffect(() => {
    resolve()
    // Re-resolve when the user navigates between surfaces (back/forward
    // or hash-based routing).
    const onPop = () => resolve()
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [resolve])

  const value = useMemo<SurfaceContextValue>(() => ({
    surface,
    isLoading,
    refresh: resolve,
    list,
  }), [surface, isLoading, resolve, list])

  return <SurfaceCtx.Provider value={value}>{children}</SurfaceCtx.Provider>
}

export function useSurface(): SurfaceContextValue {
  const ctx = useContext(SurfaceCtx)
  if (!ctx) {
    // Components rendered outside the provider (Storybook, isolated
    // tests) get the fallback so they don't crash.
    return {
      surface: FALLBACK,
      isLoading: false,
      refresh: async () => {},
      list: async () => [FALLBACK],
    }
  }
  return ctx
}

/** Sugar for the common case — just the active surface's key. Used by
 *  AppRouter / shells when passing the surface scope into ComponentRegistry. */
export function useSurfaceKey(): string {
  return useSurface().surface.key
}
