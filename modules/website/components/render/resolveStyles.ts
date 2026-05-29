import type { WebNodeData } from '@/lib/api'

/**
 * Built-in breakpoint min-widths (px). Mirrors Tailwind defaults so projects
 * without custom WebBreakpoint records still render correctly.
 * 'base' is mobile-first (no media query).
 */
const BUILTIN_BREAKPOINTS: Record<string, number> = {
  base: 0,
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
}

const STATE_TO_SELECTOR: Record<string, string> = {
  default: '',
  hover: ':hover',
  focus: ':focus',
  active: ':active',
  disabled: ':disabled',
  visited: ':visited',
}

/**
 * Convert a number to a CSS unit string. Bare numbers become px; strings pass through.
 */
function toCssValue(v: string | number): string {
  if (typeof v === 'number') return `${v}px`
  return v
}

/**
 * camelCase → kebab-case for CSS properties.
 * paddingTop → padding-top
 */
function cssProp(p: string): string {
  return p.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)
}

function declarations(rules: Record<string, string | number>): string {
  return Object.entries(rules)
    .map(([k, v]) => `${cssProp(k)}: ${toCssValue(v)};`)
    .join(' ')
}

/**
 * Emit a single CSS stylesheet (as a string) for one node's per-breakpoint, per-state styles.
 * The selector is scoped to `[data-wn="<nodeId>"]` so styles never leak.
 *
 * Returns '' if the node has no styles.
 */
export function resolveNodeStyles(node: WebNodeData, breakpoints: Record<string, number> = BUILTIN_BREAKPOINTS): string {
  const styles = node.styles
  if (!styles) return ''

  const selectorBase = `[data-wn="${node.id}"]`
  const out: string[] = []

  // Emit base first, then ascending breakpoints (mobile-first)
  const ordered = Object.keys(styles).sort((a, b) => (breakpoints[a] ?? 0) - (breakpoints[b] ?? 0))

  for (const bp of ordered) {
    const stateMap = styles[bp]
    if (!stateMap) continue

    const blocks: string[] = []
    for (const [state, rules] of Object.entries(stateMap)) {
      if (!rules || Object.keys(rules).length === 0) continue
      const stateSel = STATE_TO_SELECTOR[state] ?? ''
      blocks.push(`${selectorBase}${stateSel} { ${declarations(rules)} }`)
    }
    if (blocks.length === 0) continue

    const minW = breakpoints[bp] ?? 0
    if (minW === 0) {
      out.push(blocks.join('\n'))
    } else {
      out.push(`@media (min-width: ${minW}px) {\n${blocks.join('\n')}\n}`)
    }
  }

  return out.join('\n')
}

/**
 * Aggregate styles across many nodes into a single stylesheet.
 */
export function resolveTreeStyles(nodes: WebNodeData[], breakpoints?: Record<string, number>): string {
  return nodes
    .map((n) => resolveNodeStyles(n, breakpoints))
    .filter(Boolean)
    .join('\n')
}

export { BUILTIN_BREAKPOINTS }
