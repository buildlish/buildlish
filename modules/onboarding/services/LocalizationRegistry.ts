import { LOCALIZATIONS, getLocalization, type Localization } from '../data/localizations'

/**
 * LocalizationRegistry — the only place that turns a country code into
 * concrete defaults (currency, VAT, calendar, payroll engine, e-invoicing
 * scheme, COA template).
 *
 * Why a service on top of the data file:
 *   - the data file is the *source of truth* (one row per country)
 *   - the service adds caching, merge semantics, and the resolve()
 *     contract that other modules consume
 *   - third-party modules can `register()` extra countries at boot to
 *     extend support without forking onboarding
 *
 * Consumers:
 *   - `onboarding.update_profile` skill — when the user gives us their
 *     country, we pre-populate currency/locale/calendar/textDirection
 *     so the rest of the conversation can talk in their terms
 *   - `onboarding.propose_plan` skill — merges country defaults into
 *     the recipe's `localizationOverrides` before serialising the plan
 *   - TenantProvisioner.applyLocalization — falls back to registry
 *     values when the plan params are sparse (so a minimal plan still
 *     produces a complete localized tenant)
 *
 * Override precedence (highest wins):
 *   1. Explicit plan step params
 *   2. Recipe.localizationOverrides
 *   3. BusinessProfile.{currency, locale, calendar, ...}
 *   4. LocalizationRegistry country defaults (this file)
 *   5. Global system defaults (USD / en_US / gregorian)
 */
export class LocalizationRegistry {
  private static overlays = new Map<string, Partial<Localization>>()

  /**
   * Look up a country's defaults. Returns undefined for unknown
   * country codes so callers can decide whether to fall back to a
   * generic profile or refuse.
   */
  static get(countryCode: string): Localization | undefined {
    if (!countryCode) return undefined
    const code = countryCode.toUpperCase()
    const base = getLocalization(code)
    const overlay = this.overlays.get(code)
    if (!base) return overlay ? ({ countryCode: code, countryName: code, ...overlay } as Localization) : undefined
    if (!overlay) return base
    return { ...base, ...overlay }
  }

  /**
   * Resolve a partial localization (e.g. just `{ countryCode: 'SA' }`)
   * into a fully-populated object by filling missing fields from the
   * registry. Explicit values in `partial` always win.
   *
   * Used by `propose_plan` to ensure the ConfigurationPlan it stores
   * is reproducible — re-applying the same plan tomorrow produces the
   * same result even if the registry shifts (because the resolved
   * values are baked into the plan).
   */
  static resolve(partial: Partial<Localization> & { countryCode?: string }): Localization | undefined {
    const country = partial.countryCode ? this.get(partial.countryCode) : undefined
    if (!country) return undefined
    // partial overrides country defaults; undefined keys fall through.
    const out: any = { ...country }
    for (const [k, v] of Object.entries(partial)) {
      if (v !== undefined && v !== null) out[k] = v
    }
    return out as Localization
  }

  /** List every supported country (data + overlays merged). */
  static list(): Localization[] {
    const out = new Map<string, Localization>()
    for (const l of LOCALIZATIONS) out.set(l.countryCode, l)
    for (const [code, overlay] of this.overlays) {
      const base = out.get(code)
      out.set(code, base ? ({ ...base, ...overlay } as Localization) : ({ countryCode: code, countryName: code, ...overlay } as Localization))
    }
    return Array.from(out.values()).sort((a, b) => a.countryName.localeCompare(b.countryName))
  }

  /**
   * Register or extend country data at boot. Lets third-party modules
   * add country support (or override specific fields like a custom
   * payroll engine code) without editing this module.
   */
  static register(countryCode: string, data: Partial<Localization>): void {
    if (!countryCode) return
    const code = countryCode.toUpperCase()
    const existing = this.overlays.get(code) || {}
    this.overlays.set(code, { ...existing, ...data })
  }

  /** Test helper. */
  static reset(): void {
    this.overlays.clear()
  }
}

/**
 * Re-export the type for consumers so they can import from one place.
 */
export type { Localization } from '../data/localizations'
