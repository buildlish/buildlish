/**
 * lingui-bootstrap — wire Lingui's i18n singleton into Buildlish.
 *
 * Called once during app boot (before the React tree mounts). Loads
 * the compiled catalog for the active locale, registers it on the
 * shared `@lingui/core` i18n object, and arranges for re-load when
 * the user changes locale at runtime.
 *
 * Catalogs are auto-discovered the same way the legacy dotted-key
 * files are — Vite's `import.meta.glob` over every module's
 * `i18n/messages/<locale>.ts` (the compiled output of
 * `pnpm i18n:compile`). New modules get wired automatically by
 * dropping a `<Trans>` and running extract+compile.
 *
 * Coexistence with the legacy system:
 *   - The dotted-key catalogs (`modules/<m>/i18n/<locale>.ts`) keep
 *     loading via `modules/web/lib/i18n.ts`.
 *   - This file loads the Lingui catalogs alongside them.
 *   - The shim in i18n.ts checks Lingui first when given a string id
 *     that looks like an unkeyed source-language message; if Lingui
 *     doesn't have it, it falls back to the legacy dotted lookup.
 *   - Result: components migrate one at a time, both formats render
 *     translations for the duration of the migration.
 */
import { i18n } from '@lingui/core'

type CompiledCatalog = { messages: Record<string, string | unknown[]> }

// Compiled Lingui catalogs from every module. The TS files Lingui
// produces look like `export const messages = { ... }`, so we grab
// `messages` and feed it to i18n.load().
const compiledCatalogs = import.meta.glob<CompiledCatalog>(
  '../../*/i18n/messages/*.ts',
  { eager: true },
)

const cataloguesByLocale = new Map<string, Record<string, string | unknown[]>>()
for (const [filePath, mod] of Object.entries(compiledCatalogs)) {
  if (!mod?.messages) continue
  const match = filePath.match(/\/([^/]+)\.ts$/)
  const locale = match?.[1]
  if (!locale) continue
  const existing = cataloguesByLocale.get(locale) || {}
  cataloguesByLocale.set(locale, { ...existing, ...mod.messages })
}

let activated: string | null = null

/**
 * Load every known Lingui catalog into the i18n singleton. Idempotent —
 * safe to call multiple times. Returns the list of locales for which a
 * Lingui catalog was actually found (so the UI can render only those
 * in the locale picker without showing empty AR catalog rows).
 */
export function loadLinguiCatalogs(): string[] {
  for (const [locale, messages] of cataloguesByLocale) {
    i18n.load(locale, messages)
  }
  return Array.from(cataloguesByLocale.keys())
}

/**
 * Activate a locale — switches the i18n singleton, which causes the
 * `<I18nProvider>` subscriber to re-render every `<Trans>` block.
 * `loadLinguiCatalogs()` is called lazily on first activation so the
 * compiled catalogs are pulled into i18n exactly once per page.
 */
export function activateLocale(locale: string): void {
  if (activated === null) loadLinguiCatalogs()
  i18n.activate(locale)
  activated = locale
}

/**
 * Returns true when the given locale has a Lingui catalog OR when no
 * Lingui catalogs exist at all (so the shim falls through to legacy).
 * Used by i18n.ts to decide whether to consult Lingui at all.
 */
export function hasLinguiCatalog(locale: string): boolean {
  return cataloguesByLocale.has(locale)
}

export { i18n as linguiI18n }
