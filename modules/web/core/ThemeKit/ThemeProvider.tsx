import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { ThemeRegistry } from './ThemeRegistry'
import type { Theme, ThemeMode, ThemeTokens } from './types'

/**
 * ThemeProvider — applies a theme to the subtree.
 *
 *   <ThemeProvider theme="stripe">
 *     <App />
 *   </ThemeProvider>
 *
 * Behaviour:
 *   1. Looks up the theme by id in ThemeRegistry.
 *   2. Renders a wrapper `<div data-bl-theme="stripe">…children</div>`
 *      with the theme's tokens injected as inline CSS variables.
 *   3. Also emits a scoped `<style>` block carrying the theme's raw
 *      CSS (keyframes, gradients, signature effects) — re-keyed from
 *      `:root` to `[data-bl-theme="stripe"]` so multiple themes can
 *      coexist on the same page (e.g. previewing a theme inside an
 *      admin shell that uses a different one).
 *   4. Exposes `useTheme()` and `useThemeSetter()` to descendants.
 *
 * Theme switching is reactive: changing the `theme` prop or calling
 * `setTheme()` from the hook re-injects styles atomically — no FOUC.
 *
 * Mode is the prefers-color-scheme hint. When a theme declares
 * `mode: 'both'`, it inherits the system preference; explicit
 * `dark` / `light` overrides on the provider win.
 */

interface ThemeContextValue {
  theme: Theme | undefined
  themeId: string | null
  mode: ThemeMode | undefined
  setTheme: (id: string) => void
  setMode: (mode: ThemeMode | undefined) => void
}

const ThemeCtx = createContext<ThemeContextValue | null>(null)

export interface ThemeProviderProps {
  /** Theme id from ThemeRegistry. Falls back to registry default. */
  theme?: string | null
  /** Force light/dark; defaults to whatever the theme advertises. */
  mode?: ThemeMode
  /** Apply globally to `:root` instead of scoping to a wrapper element.
   *  Useful when one theme owns the whole document (most apps). */
  global?: boolean
  /** Wrapper className passthrough. */
  className?: string
  children: React.ReactNode
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  theme: themeProp,
  mode: modeProp,
  global = false,
  className,
  children,
}) => {
  const [themeId, setThemeIdState] = useState<string | null>(themeProp ?? null)
  const [mode, setModeState] = useState<ThemeMode | undefined>(modeProp)

  // Reflect prop changes so a parent can drive the theme imperatively.
  useEffect(() => { setThemeIdState(themeProp ?? null) }, [themeProp])
  useEffect(() => { setModeState(modeProp) }, [modeProp])

  const theme = useMemo(() => ThemeRegistry.resolve(themeId), [themeId])

  const ctxValue = useMemo<ThemeContextValue>(() => ({
    theme,
    themeId: theme?.id || null,
    mode: mode || theme?.mode,
    setTheme: (id) => setThemeIdState(id),
    setMode:  (m)  => setModeState(m),
  }), [theme, mode])

  const scopeSelector = global ? ':root' : `[data-bl-theme="${theme?.id || 'none'}"]`
  const inlineStyle = useMemo(
    () => (theme ? buildTokensRule(theme, scopeSelector) : ''),
    [theme, scopeSelector],
  )

  // When `global: true`, also inject into the document head so anything
  // outside the wrapper (modals, portals, toasts) receives the tokens.
  useEffect(() => {
    if (!global || !theme) return
    const styleEl = document.createElement('style')
    styleEl.dataset.blThemeGlobal = theme.id
    styleEl.textContent = inlineStyle
    document.head.appendChild(styleEl)
    if (mode === 'dark' || (theme.mode === 'dark' && !mode)) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    return () => { styleEl.remove() }
  }, [global, theme, inlineStyle, mode])

  if (global) {
    return (
      <ThemeCtx.Provider value={ctxValue}>
        {children}
      </ThemeCtx.Provider>
    )
  }

  return (
    <ThemeCtx.Provider value={ctxValue}>
      <div
        data-bl-theme={theme?.id || 'none'}
        className={className}
        style={{ display: 'contents' }}
      >
        {theme && (
          <style
            data-bl-theme-scope={theme.id}
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: inlineStyle }}
          />
        )}
        {children}
      </div>
    </ThemeCtx.Provider>
  )
}

/** Read the active theme + setters. Throws if used outside a provider. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeCtx)
  if (!ctx) {
    throw new Error('useTheme() must be used inside <ThemeProvider>')
  }
  return ctx
}

/** Read-only — returns null when there's no provider. Safer for
 *  optional consumers (deep components that work with or without theming). */
export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeCtx)
}

// ─── Token assembly ───────────────────────────────────────────────────

/**
 * Build the final CSS rule for a theme + selector.
 *
 *   - If the theme ships `tokens`, build a `:root { … }` block from them.
 *   - If the theme ships `css`, rewrite every `:root` to the active
 *     selector so the block stays scoped.
 *   - If both, the structured `tokens` win for declared keys and
 *     anything in `css` lives alongside (used for keyframes, gradients).
 */
function buildTokensRule(theme: Theme, selector: string): string {
  const parts: string[] = []

  if (theme.tokens) {
    parts.push(`${selector} {`, tokensToVars(theme.tokens), '}')
  }

  if (theme.css) {
    // Replace `:root` with the active selector. Be conservative — only
    // rewrite stand-alone `:root` tokens, not substrings.
    const scoped = theme.css.replace(/(^|[\s,{])(:root)\b/g, `$1${selector}`)
    parts.push(scoped)
  }

  return parts.join('\n')
}

const TOKEN_KEY_MAP: Record<keyof ThemeTokens, string> = {
  bg:                'bg',
  surface:           'surface',
  surfaceWarm:       'surface-warm',
  surface2:          'surface-2',
  surface3:          'surface-3',
  fg:                'fg',
  fg2:               'fg-2',
  muted:             'muted',
  meta:              'meta',
  border:            'border',
  borderSoft:        'border-soft',
  accent:            'accent',
  accentOn:          'accent-on',
  accentHover:       'accent-hover',
  accentActive:      'accent-active',
  success:           'success',
  warn:              'warn',
  danger:            'danger',
  info:              'info',
  fontDisplay:       'font-display',
  fontBody:          'font-body',
  fontMono:          'font-mono',
  textXs:            'text-xs',
  textSm:            'text-sm',
  textBase:          'text-base',
  textLg:            'text-lg',
  textXl:            'text-xl',
  text2xl:           'text-2xl',
  text3xl:           'text-3xl',
  text4xl:           'text-4xl',
  leadingBody:       'leading-body',
  leadingTight:      'leading-tight',
  trackingDisplay:   'tracking-display',
  space1:            'space-1',
  space2:            'space-2',
  space3:            'space-3',
  space4:            'space-4',
  space5:            'space-5',
  space6:            'space-6',
  space8:            'space-8',
  space12:           'space-12',
  sectionYDesktop:   'section-y-desktop',
  sectionYTablet:    'section-y-tablet',
  sectionYPhone:     'section-y-phone',
  radiusSm:          'radius-sm',
  radiusMd:          'radius-md',
  radiusLg:          'radius-lg',
  radiusPill:        'radius-pill',
  elevFlat:          'elev-flat',
  elevRing:          'elev-ring',
  elevRaised:        'elev-raised',
  focusRing:         'focus-ring',
  motionFast:        'motion-fast',
  extra:             '',
}

function tokensToVars(tokens: ThemeTokens): string {
  const lines: string[] = []
  for (const [k, v] of Object.entries(tokens)) {
    if (v === undefined || v === null) continue
    if (k === 'extra' && typeof v === 'object') {
      for (const [ek, ev] of Object.entries(v as Record<string, any>)) {
        lines.push(`  --bl-${ek}: ${ev};`)
      }
      continue
    }
    const cssName = TOKEN_KEY_MAP[k as keyof ThemeTokens]
    if (!cssName) continue
    lines.push(`  --bl-${cssName}: ${v};`)
  }
  return lines.join('\n')
}
