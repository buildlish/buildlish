import { useThemeStore } from './theme'
import { useLocaleStore } from './locale'

/** Shape returned by GET /api/auth/preferences */
interface UserPreferences {
  theme?: 'light' | 'dark' | 'system'
  primaryColor?: string
  radius?: string
  locale?: string
  direction?: 'ltr' | 'rtl'
  languageId?: string
  sidebarCollapsed?: boolean
}

/**
 * Apply preferences from DB response into Zustand stores.
 * Called once on login / session restore.
 */
export function applyPreferences(prefs: UserPreferences) {
  if (!prefs) return

  const theme = useThemeStore.getState()
  const locale = useLocaleStore.getState()

  if (prefs.theme) theme.setTheme(prefs.theme)
  if (prefs.primaryColor) theme.setPrimaryColor(prefs.primaryColor)
  if (prefs.radius) theme.setRadius(prefs.radius)

  if (prefs.locale || prefs.direction || prefs.languageId) {
    locale.setLocale(
      prefs.locale || locale.locale,
      prefs.direction || locale.direction,
      prefs.languageId || locale.languageId
    )
  }
}

/**
 * Read current state from Zustand stores into a flat object.
 */
function collectPreferences(): UserPreferences {
  const { theme, primaryColor, radius } = useThemeStore.getState()
  const { locale, direction, languageId } = useLocaleStore.getState()
  return { theme, primaryColor, radius, locale, direction, languageId }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
let currentToken: string | null = null

/**
 * Debounced save — persists current store values to the DB.
 */
function debouncedSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(async () => {
    if (!currentToken) return
    try {
      await fetch('/api/auth/preferences', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${currentToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(collectPreferences()),
      })
    } catch {
      // Silent fail — localStorage still persists as fallback
    }
  }, 1000)
}

let unsubTheme: (() => void) | null = null
let unsubLocale: (() => void) | null = null

/**
 * Start watching Zustand store changes and syncing to DB.
 * Call once after login with the auth token.
 */
export function startPreferenceSync(token: string) {
  stopPreferenceSync()
  currentToken = token

  unsubTheme = useThemeStore.subscribe(debouncedSave)
  unsubLocale = useLocaleStore.subscribe(debouncedSave)
}

/**
 * Stop watching store changes (on logout).
 */
export function stopPreferenceSync() {
  currentToken = null
  if (saveTimer) clearTimeout(saveTimer)
  if (unsubTheme) { unsubTheme(); unsubTheme = null }
  if (unsubLocale) { unsubLocale(); unsubLocale = null }
}
