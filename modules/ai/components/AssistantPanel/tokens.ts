/**
 * Aurora hex tokens duplicated here so the AssistantPanel renders
 * correctly even when consumed by a host that doesn't import the
 * @buildlish/website brand kit (e.g. the tenant runtime). Keep in
 * sync with platfrom/website/src/lib/brand.ts.
 */
export const AURORA = {
  coral:    '#FF6B5A',
  marigold: '#FFC93C',
  mint:     '#2DD4BF',
  iris:     '#818CF8',
} as const

export const AURORA_HUES = [
  '#FF6B5A',
  '#FFA055',
  '#FFC93C',
  '#2DD4BF',
  '#7DD3FC',
  '#818CF8',
]

export const YAHYA_GRADIENT = 'linear-gradient(135deg, #FF6B5A, #818CF8)'
