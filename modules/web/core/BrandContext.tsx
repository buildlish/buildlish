/**
 * BrandContext — white-label brand for the current install.
 *
 * Loads the active CompanyTheme via GET /api/auth/brand on app boot,
 * exposes it via useBrand(), and hot-patches three DOM things so the
 * browser frame matches the brand even before any React renders below
 * top-level:
 *
 *   1. <title>            — tab name shows the customer's brand
 *   2. <link rel=icon>    — favicon is replaced with the brand mark
 *   3. CSS variables       — --primary / --primary-foreground on :root
 *
 * Everything is best-effort: if /api/auth/brand fails (DB down, fresh
 * install before setup, etc.) the platform default ("Buildlish") shows.
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useSurface } from './SurfaceContext'

export interface Brand {
  brandName: string
  logoUrl: string
  logoDarkUrl: string
  faviconUrl: string
  primaryColor: string         // HSL triple "h s% l%"
  primaryForeground: string
  fontFamily?: string | null
  borderRadius?: string | null
  /** Per-tenant copy for the home hero. All optional — when absent, the
   *  HeroWidget falls back to i18n keys then hardcoded English. Stored
   *  in `CompanyTheme.metadata.homeCopy.*` so no schema changes are
   *  required to ship; an admin form sets them via the brand settings
   *  page. Tokens supported in greeting / headline / placeholder:
   *    `{brand}`  → brand.brandName
   *    `{name}`   → current user's first name
   */
  homeGreeting?: string | null
  homeHeadline?: string | null
  homePlaceholder?: string | null
}

const FALLBACK: Brand = {
  brandName: 'Buildlish',
  logoUrl: '/logo.svg',
  logoDarkUrl: '/logo-white.svg',
  faviconUrl: '/icon.svg',
  primaryColor: '271 76% 40%',
  primaryForeground: '0 0% 100%',
}

/**
 * Coerce an arbitrary value to a display string.
 *
 * Brand fields can leak as objects in two ways:
 *   • Translatable columns (e.g. Company.name with translate:true) are
 *     stored as JSONB `{ en: 'X', ar: 'Y' }` and the auto-API returns
 *     them as-is.
 *   • The auto-API error shape is `{ code, message }`; if a 4xx slips
 *     through and we treat the body as a row we'd render that object.
 *
 * Anything object-shaped gets reduced to the first sensible string
 * value so React's reconciler never sees an unrenderable child.
 */
function coerceString(v: unknown, fallback: string): string {
  if (v == null) return fallback
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>
    // Translatable JSONB → pick a locale: en, default, then first.
    const preferred = (typeof o.en === 'string' && o.en)
      || (typeof o.default === 'string' && o.default)
    if (preferred) return preferred
    const firstString = Object.values(o).find((x) => typeof x === 'string')
    if (typeof firstString === 'string') return firstString
  }
  return fallback
}

interface BrandContextValue {
  brand: Brand
  isLoading: boolean
  /** Re-fetch (call after the user changes brand settings). */
  refresh: () => Promise<void>
  /** Optimistically patch the brand without a round-trip (used by the
   *  onboarding wizard live preview). */
  preview: (partial: Partial<Brand>) => void
}

const BrandCtx = createContext<BrandContextValue | null>(null)

function applyToDom(b: Brand) {
  if (typeof document === 'undefined') return

  document.title = b.brandName

  // Favicon — replace existing <link rel="icon"> (Vite injects one at
  // /vite.svg by default) without duplicating.
  let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.href = b.faviconUrl

  // CSS variables. shadcn/ui themes read `hsl(var(--primary))` so the
  // value is the bare HSL triple — no `hsl()` wrapper here.
  const root = document.documentElement
  root.style.setProperty('--primary', b.primaryColor)
  root.style.setProperty('--primary-foreground', b.primaryForeground)
}

export const BrandProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [brand, setBrand] = useState<Brand>(FALLBACK)
  const [isLoading, setIsLoading] = useState(true)
  // The active surface can pin a specific CompanyTheme via brandThemeId
  // (e.g. portal.acme.com always uses Acme's customer-facing theme,
  // regardless of which theme the admin marked as the company's active
  // one). When set, we resolve through the surface; otherwise fall back
  // to /api/auth/brand which returns whichever theme is isActive=true.
  const { surface } = useSurface()
  const surfaceBrandThemeId = surface?.brandThemeId || null

  const load = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const endpoint = surfaceBrandThemeId
        ? `/api/v1/company_themes/${encodeURIComponent(surfaceBrandThemeId)}`
        : '/api/auth/brand'
      const res = await fetch(endpoint)
      if (res.ok) {
        const json = await res.json()
        const raw = json?.data
        if (raw) {
          // /api/v1/company_themes/:id returns the raw CompanyTheme row;
          // /api/auth/brand returns the public-shaped Brand. Normalise.
          // Every field gets coerceString() so any translatable JSONB
          // (e.g. Company.name = { en, ar }) or stray error-shaped object
          // becomes a renderable string before it can crash JSX.
          const pickBrandName = raw.brandName ?? raw.metadata?.brandName ?? raw.name
          // Home-hero copy lives in metadata.homeCopy.* so we can add
          // more keys without schema churn. Null when absent → widget
          // falls through to i18n then hardcoded English.
          const homeCopy = (raw.metadata?.homeCopy as Record<string, unknown> | undefined) || {}
          const pickCopy = (key: string): string | null => {
            const v = homeCopy[key]
            if (v == null) return null
            const s = coerceString(v, '')
            return s.length ? s : null
          }
          const next: Brand = {
            ...FALLBACK,
            brandName: coerceString(pickBrandName, FALLBACK.brandName),
            logoUrl: coerceString(raw.logoUrl, FALLBACK.logoUrl),
            logoDarkUrl: coerceString(raw.logoDarkUrl ?? raw.logoUrl, FALLBACK.logoDarkUrl),
            faviconUrl: coerceString(raw.faviconUrl, FALLBACK.faviconUrl),
            primaryColor: coerceString(raw.primaryColor, FALLBACK.primaryColor),
            primaryForeground: coerceString(raw.primaryForeground, FALLBACK.primaryForeground),
            fontFamily: raw.fontFamily == null ? null : coerceString(raw.fontFamily, ''),
            borderRadius: raw.borderRadius == null ? null : coerceString(raw.borderRadius, ''),
            homeGreeting: pickCopy('greeting'),
            homeHeadline: pickCopy('headline'),
            homePlaceholder: pickCopy('placeholder'),
          }
          setBrand(next)
          applyToDom(next)
          return
        }
      }
    } catch {
      // Gateway degraded / DB down — keep fallback.
    } finally {
      setIsLoading(false)
    }
    applyToDom(FALLBACK)
  }, [surfaceBrandThemeId])

  // Re-fetch whenever the surface's pinned theme changes (e.g. the
  // visitor navigates from /admin to /portal).
  useEffect(() => { load() }, [load])

  const value = useMemo<BrandContextValue>(() => ({
    brand,
    isLoading,
    refresh: load,
    preview: (partial) => {
      setBrand((prev) => {
        const next = { ...prev, ...partial }
        applyToDom(next)
        return next
      })
    },
  }), [brand, isLoading, load])

  return <BrandCtx.Provider value={value}>{children}</BrandCtx.Provider>
}

export function useBrand(): BrandContextValue {
  const ctx = useContext(BrandCtx)
  if (!ctx) {
    // Allow components to render outside the provider (e.g. Storybook,
    // tests) without crashing — they just get the fallback.
    return {
      brand: FALLBACK,
      isLoading: false,
      refresh: async () => {},
      preview: () => {},
    }
  }
  return ctx
}
