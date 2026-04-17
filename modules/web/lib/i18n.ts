import { useLocaleStore } from '@/stores/locale'

/**
 * i18n Translation Registry — Auto-discovers translations from ALL modules.
 *
 * Convention:
 *   modules/<module>/i18n/<locale>.ts   (e.g. modules/base/i18n/en_US.ts)
 *   → export default { 'base.menu.dashboard': 'Dashboard', ... }
 *
 * No manual registration needed. Just create i18n/<locale>.ts files in your
 * module folder and they're automatically loaded at startup.
 *
 * Usage in components:
 *   import { useTranslation } from '@/lib/i18n'
 *   const { t } = useTranslation()
 *   <span>{t('base.menu.dashboard')}</span>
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
 * Falls back: current locale → en_US → key itself.
 */
export function translate(key: string, locale?: string): string {
  if (!key) return ''
  const currentLocale = locale || useLocaleStore.getState().locale || 'en_US'

  // Try current locale
  const value = translations[currentLocale]?.[key]
  if (value) return value

  // Fallback to en_US
  if (currentLocale !== 'en_US') {
    const fallback = translations['en_US']?.[key]
    if (fallback) return fallback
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
