/**
 * Theme Kit — canonical theme schema.
 *
 * Themes are defined as CSS custom properties under a fixed vocabulary
 * adopted from the open-design corpus (Apache-2.0, attribution in
 * ATTRIBUTION.md). Every Buildlish component consumes tokens through
 * this vocabulary so swapping themes repaints the entire UI without
 * touching component code.
 *
 * Naming convention: `--bl-<name>` to avoid collision with host-app
 * CSS variables. Themes ship raw `:root { … }` CSS — ThemeProvider
 * scopes it onto a wrapper element and rewrites token names at boot.
 *
 * The vocabulary intentionally mirrors open-design's tokens.css schema
 * so a theme imported from there only needs prefix-rewriting (no
 * semantic translation). This keeps the 150+ open-design systems
 * usable as-is.
 */

export type ThemeMode = 'light' | 'dark' | 'both'

/** A theme registration — metadata + the raw token CSS. */
export interface Theme {
  /** Stable id — used in PersonaShellRegistry, URL state, and persistence. */
  id: string
  /** Display name. */
  name: string
  /** One-line description for theme pickers. */
  description?: string
  /** Category for grouping in pickers ('Premium', 'Editorial', 'Playful'…). */
  category?: string
  /** Whether the theme is light, dark, or supports both. */
  mode?: ThemeMode
  /** Module that registered the theme — for tooling attribution. */
  module?: string
  /**
   * Raw CSS — a `:root { … }` block (or any scoped selector). The
   * ThemeProvider rewrites `:root` to the active wrapper selector at
   * mount time so the same CSS works global or scoped.
   *
   * Anything after the root block is injected verbatim — themes use
   * this to add custom keyframes, gradients, or signature effects
   * (e.g. Stripe's animated multicolor mesh, Linear's aurora ribbon).
   */
  css: string
  /**
   * Optional structured token overrides — set these if your theme is
   * authored directly in TS rather than vendored from CSS. When
   * provided, the ThemeProvider builds the `:root { … }` block from
   * this object instead of using `css`.
   */
  tokens?: ThemeTokens
}

/**
 * Structured token shape — mirrors the open-design vocabulary.
 *
 * Every key is optional so a theme can declare only what it overrides.
 * Anything unspecified inherits from the previous active theme (or the
 * built-in default for `Default` theme).
 */
export interface ThemeTokens {
  // ── Surfaces ────────────────────────────────────────────────────────
  bg?: string
  surface?: string
  surfaceWarm?: string
  surface2?: string
  surface3?: string

  // ── Foreground / text scale ─────────────────────────────────────────
  fg?: string
  fg2?: string
  muted?: string
  meta?: string

  // ── Borders ─────────────────────────────────────────────────────────
  border?: string
  borderSoft?: string

  // ── Accents ─────────────────────────────────────────────────────────
  accent?: string
  accentOn?: string
  accentHover?: string
  accentActive?: string

  // ── Semantic states ─────────────────────────────────────────────────
  success?: string
  warn?: string
  danger?: string
  info?: string

  // ── Typography ──────────────────────────────────────────────────────
  fontDisplay?: string
  fontBody?: string
  fontMono?: string

  textXs?: string
  textSm?: string
  textBase?: string
  textLg?: string
  textXl?: string
  text2xl?: string
  text3xl?: string
  text4xl?: string

  leadingBody?: string | number
  leadingTight?: string | number
  trackingDisplay?: string

  // ── Spacing ─────────────────────────────────────────────────────────
  space1?: string
  space2?: string
  space3?: string
  space4?: string
  space5?: string
  space6?: string
  space8?: string
  space12?: string

  sectionYDesktop?: string
  sectionYTablet?: string
  sectionYPhone?: string

  // ── Radii ───────────────────────────────────────────────────────────
  radiusSm?: string
  radiusMd?: string
  radiusLg?: string
  radiusPill?: string

  // ── Elevation ───────────────────────────────────────────────────────
  elevFlat?: string
  elevRing?: string
  elevRaised?: string
  focusRing?: string

  // ── Motion ──────────────────────────────────────────────────────────
  motionFast?: string

  /** Free-form escape hatch — anything not in the vocabulary above
   *  lands here as a raw `--bl-<key>` token. */
  extra?: Record<string, string | number>
}
