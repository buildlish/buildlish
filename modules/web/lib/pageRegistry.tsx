import React from 'react'

/**
 * Page Registry — Auto-discovers page components from ALL modules.
 *
 * Convention:
 *   modules/<module>/components/pages/<page_name>.tsx
 *   → export default YourPageComponent
 *   → filename becomes the page name
 *
 * In menu manifests:
 *   { "metadata": { "component": "discuss_page" } }
 *
 * No manual registration needed. Just create the file in your module
 * and add a menu item with metadata.component pointing to the filename.
 */

export interface PageProps {
  token: string
  user?: any
  [key: string]: any
}

type PageComponent = React.ComponentType<PageProps>

const _registry = new Map<string, PageComponent>()
const _fullPageSet = new Set<string>()

// ── Auto-discover pages from all modules ──
// Glob pattern: modules/*/components/pages/*.tsx (relative to this file → ../../)
const pageModules = import.meta.glob<{ default: PageComponent; fullPage?: boolean }>(
  '../../*/components/pages/*.tsx',
  { eager: true }
)

for (const [path, mod] of Object.entries(pageModules)) {
  // Extract page name from filename: ../../mail/components/pages/discuss_page.tsx → "discuss_page"
  const match = path.match(/\/([^/]+)\.tsx$/)
  if (match && mod.default) {
    _registry.set(match[1], mod.default)
    if (mod.fullPage) _fullPageSet.add(match[1])
  }
}

/** Register a custom page component (for programmatic use) */
export function registerPage(name: string, component: PageComponent): void {
  _registry.set(name, component)
}

/** Look up a registered page by name */
export function getPage(name: string): PageComponent | undefined {
  return _registry.get(name)
}

/** Check if a page is registered */
export function hasPage(name: string): boolean {
  return _registry.has(name)
}

/** Check if a page wants full-page rendering (no AppShell sidebar/header) */
export function isFullPage(name: string): boolean {
  return _fullPageSet.has(name)
}
