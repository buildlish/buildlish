import { useLocaleStore } from '@/stores/locale'
import { linguiI18n, hasLinguiCatalog } from '@/lib/lingui-bootstrap'

/**
 * i18n Translation Registry — Auto-discovers translations from ALL modules.
 *
 * Two formats co-exist during the Lingui migration:
 *
 *   1. **Legacy dotted keys** (this file) — `modules/<m>/i18n/<locale>.ts`
 *      exports a flat map keyed `'base.menu.dashboard'`. Call sites use
 *      `useTranslation().t('base.menu.dashboard')`. Still authoritative
 *      for any key that contains a dot.
 *
 *   2. **Lingui catalogs** (compiled from `<Trans>` + `t` macro usage)
 *      live at `modules/<m>/i18n/messages/<locale>.ts`, loaded by
 *      `lib/lingui-bootstrap.ts`. The source string IS the key
 *      ("Welcome back, {name}"), so call sites need no dotted-key
 *      maintenance.
 *
 * The `t()` helper here picks the right backend per call:
 *   - key contains a `.`  → legacy dotted lookup (preserves every
 *                            existing call site exactly).
 *   - key has no dots     → Lingui first, legacy second.
 *
 * Result: components can migrate to `<Trans>` one at a time. Both
 * formats render translations for the entirety of the migration.
 *
 * Usage (legacy, still works):
 *   import { useTranslation } from '@/lib/i18n'
 *   const { t } = useTranslation()
 *   <span>{t('base.menu.dashboard')}</span>
 *
 * Usage (new — preferred for new code):
 *   import { Trans } from '@lingui/macro'
 *   <Trans>Welcome back, {firstName}</Trans>
 */

type TranslationMap = Record<string, string>

const translations: Record<string, TranslationMap> = {}

// ── Auto-discover translations from all modules ──
// Glob pattern: modules/*/i18n/*.ts (relative to this file → ../../)
const i18nModules = import.meta.glob<{ default: TranslationMap }>(
  '../../*/i18n/*.ts',
  { eager: true }
)

for (const [path, mod] of Object.entries(i18nModules)) {
  // Extract locale from filename: ../../base/i18n/en_US.ts → "en_US"
  // Skip index.ts files
  const match = path.match(/\/([^/]+)\.ts$/)
  if (!match || match[1] === 'index' || !mod.default) continue

  const locale = match[1]
  if (!translations[locale]) {
    translations[locale] = {}
  }
  Object.assign(translations[locale], mod.default)
}

/**
 * Register translations programmatically (for addons or dynamic loading).
 */
export function registerTranslations(locale: string, map: TranslationMap): void {
  if (!translations[locale]) {
    translations[locale] = {}
  }
  Object.assign(translations[locale], map)
}

/**
 * Get a translated string for the given key and locale.
 *
 * Backend choice:
 *   - key contains `.`  → legacy dotted-key catalog (`<locale>.ts`)
 *   - key has no dots   → Lingui catalog first, then legacy
 *
 * Why this split: existing code uses `t('base.menu.dashboard')` —
 * those keys MUST resolve from the legacy map. New code uses
 * `t\`Welcome back\`` which becomes a lookup keyed on the English
 * source string itself — those route through Lingui. The two
 * never collide because dotted keys aren't valid English sentences.
 */
export function translate(key: string, locale?: string): string {
  if (!key) return ''
  const currentLocale = locale || useLocaleStore.getState().locale || 'en_US'

  // Lingui-first path for unkeyed source strings.
  const looksLikeDottedKey = key.includes('.') && !/\s/.test(key)
  if (!looksLikeDottedKey && hasLinguiCatalog(currentLocale)) {
    const linguiVal = linguiI18n._(key)
    // Lingui returns the key itself when missing; treat that as a miss
    // so the legacy map below still gets a chance.
    if (linguiVal && linguiVal !== key) return linguiVal
  }

  // Legacy dotted-key catalog.
  const value = translations[currentLocale]?.[key]
  if (value) return value

  // Fallback to en_US in the legacy map.
  if (currentLocale !== 'en_US') {
    const fallback = translations['en_US']?.[key]
    if (fallback) return fallback
  }

  // Lingui en_US source-string fallback (catches new code without a
  // localised translation yet — they get the English source instead
  // of the dev seeing a raw key).
  if (!looksLikeDottedKey) {
    const linguiSource = linguiI18n._(key)
    if (linguiSource && linguiSource !== key) return linguiSource
  }

  // Return the key itself (strip module prefix for readability)
  const lastDot = key.lastIndexOf('.')
  return lastDot >= 0 ? key.substring(lastDot + 1) : key
}

/**
 * React hook for translations. Re-renders when locale changes.
 */
export function useTranslation() {
  const locale = useLocaleStore((s) => s.locale)

  const t = (key: string, params?: Record<string, string | number>): string => {
    let text = translate(key, locale)
    // Simple parameter interpolation: t('hello', { name: 'World' }) → "Hello {name}" → "Hello World"
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v))
      }
    }
    return text
  }

  return { t, locale }
}

/**
 * Get all available locales that have translations.
 */
export function getAvailableLocales(): string[] {
  return Object.keys(translations)
}

/**
 * Get all registered translations (for debugging).
 */
export function getAllTranslations(): Record<string, TranslationMap> {
  return translations
}
