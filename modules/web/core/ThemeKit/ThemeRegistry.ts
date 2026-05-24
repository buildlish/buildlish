import type { Theme, ThemeMode } from './types'

/**
 * ThemeRegistry — the catalog of themes available to ThemeProvider.
 *
 * Themes register themselves at module load time:
 *
 *   ThemeRegistry.register({
 *     id: 'stripe',
 *     name: 'Stripe',
 *     description: 'Premium fintech — signature violet, navy headings, blue-tinted shadows',
 *     category: 'Premium',
 *     mode: 'light',
 *     css: stripeCss,  // raw `:root { … }` block
 *   })
 *
 * Personas (and individual users) pick a theme id via their preferences.
 * The Shell Kit's WorkbenchShell reads the active id, hands it to
 * ThemeProvider, and the entire UI repaints — no component code touched.
 *
 * The default Buildlish theme registers at boot under id `'default'`
 * so consumers always have something to fall back to when a persona's
 * configured theme id is unknown.
 */

class _ThemeRegistry {
  private themes = new Map<string, Theme>()
  private defaultId: string | null = null

  register(theme: Theme): void {
    this.themes.set(theme.id, theme)
    if (!this.defaultId) this.defaultId = theme.id
  }

  /** Bulk register — used by built-in theme packs. */
  registerAll(themes: Theme[]): void {
    for (const t of themes) this.register(t)
  }

  /** Look up by id. Returns the registered theme or undefined. */
  get(id: string): Theme | undefined {
    return this.themes.get(id)
  }

  has(id: string): boolean {
    return this.themes.has(id)
  }

  /** Choose which id is used when a caller asks for the default. */
  setDefault(id: string): void {
    if (this.themes.has(id)) this.defaultId = id
  }

  getDefault(): Theme | undefined {
    if (this.defaultId) return this.themes.get(this.defaultId)
    return this.themes.values().next().value
  }

  /** Resolve with safe fallback — never returns undefined unless the
   *  registry is completely empty. */
  resolve(id: string | null | undefined): Theme | undefined {
    if (id) {
      const direct = this.themes.get(id)
      if (direct) return direct
    }
    return this.getDefault()
  }

  /** All registrations, optionally filtered by mode. */
  list(mode?: ThemeMode): Theme[] {
    const list = Array.from(this.themes.values())
    if (!mode) return list
    return list.filter((t) => !t.mode || t.mode === mode || t.mode === 'both')
  }

  /** Group themes by category for picker UIs. */
  byCategory(): Record<string, Theme[]> {
    const out: Record<string, Theme[]> = {}
    for (const t of this.themes.values()) {
      const key = t.category || 'Other'
      ;(out[key] ||= []).push(t)
    }
    return out
  }

  reset(): void {
    this.themes.clear()
    this.defaultId = null
  }
}

export const ThemeRegistry = new _ThemeRegistry()

/** Public SDK alias — what third-party modules import. */
export const registerTheme = (theme: Theme) => ThemeRegistry.register(theme)
