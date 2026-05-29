/**
 * Buildlish brand kit — single source of truth for colour, gradients,
 * and copy primitives the marketing site uses.
 *
 * AURORA palette: four distinct hues each offset from the standard
 * primary they're nearest to. Coral sits between red and orange.
 * Marigold sits between yellow and amber. Mint sits between green
 * and teal. Iris sits between indigo and violet. Together they form
 * one palette without reading as "we used the rainbow."
 *
 * The four colours are the brand's signature design language — the
 * site cycles through them by section, the bento tiles each own one,
 * and the AuroraDisc / AuroraStrip motifs recur throughout.
 *
 * If you change a value here, the CSS variable equivalents in
 * globals.css need to match.
 */

// ── Primary ─────────────────────────────────────────────────────────
// Coral is the action colour — every CTA, link, focus ring on the
// site lands here. Picked because it's a warm-side hue (unusual for
// SaaS, which defaults to cool blues) and reads "ship".
export const BRAND_PRIMARY = '#FF6B5A'

// ── Aurora palette ──────────────────────────────────────────────────
// The four signature hues. Each section / tile / motif anchors to one.
export const AURORA = {
  coral:    '#FF6B5A',  // warm red-pink · primary · CTAs
  marigold: '#FFC93C',  // golden yellow · highlight · sun-side accents
  mint:     '#2DD4BF',  // teal-mint     · positive · cool-side accents
  iris:     '#818CF8',  // indigo-violet · secondary · headers, links inside chips
} as const

export type AuroraColor = keyof typeof AURORA

// Order matters — the AuroraDisc renders in this order clockwise from
// 12 o'clock, and the bento grid cycles tiles in this sequence.
export const AURORA_ORDER: AuroraColor[] = ['coral', 'marigold', 'mint', 'iris']

// ── Neutrals ────────────────────────────────────────────────────────
export const NEUTRAL = {
  ink:     '#0A0A0A',  // body text, wordmark
  paper:   '#FFFFFF',  // page background
  surface: '#FAF8F4',  // section backgrounds (warm, not antiseptic)
  border:  'rgba(10, 10, 10, 0.06)',
} as const

// ── Legacy aliases kept for any imports elsewhere in the site ──────
export const BRAND = {
  primary:  AURORA.coral,
  coral:    AURORA.coral,
  marigold: AURORA.marigold,
  mint:     AURORA.mint,
  iris:     AURORA.iris,
  emerald:  '#10b981',
  amber:    AURORA.marigold,
  pink:     '#ec4899',
  cyan:     AURORA.mint,
  violet:   AURORA.iris,
  fuchsia:  '#d946ef',
} as const

export type BrandColor = keyof typeof BRAND

// ── Gradients ───────────────────────────────────────────────────────
// `aurora` is the signature 4-stop gradient — used on the gradient-text
// in the hero headline so the brand's colour story reads in one glance.
export const BRAND_GRADIENT = {
  aurora:  [AURORA.coral, AURORA.marigold, AURORA.mint, AURORA.iris],
  sunrise: [AURORA.coral, AURORA.marigold],
  ocean:   [AURORA.mint, AURORA.iris],
} as const

// ── CSS helper ──────────────────────────────────────────────────────
export function gradient(stops: readonly string[], angle = 135): string {
  return `linear-gradient(${angle}deg, ${stops.join(', ')})`
}

// ── Logo ────────────────────────────────────────────────────────────
// The real logo SVG is at /public/logo.svg — flip back to true only
// if the file is missing and you want the dashed placeholder back.
export const LOGO_USE_PLACEHOLDER = false
export const LOGO_TEXT = 'Buildlish'
export const LOGO_INITIAL = 'B'
