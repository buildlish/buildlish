/**
 * In-memory registries the view enricher / label resolver / menu
 * filter consult at request time. Populated by `CustomizationApplier`
 * on boot and on `pack.apply`; cleared on `pack.deactivate`.
 *
 * Why a separate runtime registry and not just the DB rows?
 *   • Lookups happen per request (view fetch, label render). DB
 *     queries on the hot path would tank latency.
 *   • Some ops (label.override, view.hide_field) layer ON TOP of the
 *     persisted view rows rather than replacing them, so a query
 *     would need to JOIN every time. A boot-loaded map is one-shot.
 *   • Multi-tenant scoping is part of the lookup key, not a WHERE
 *     clause — keeps tenant overlays additive without touching the
 *     base view definition.
 *
 * Tenant key:
 *   • `null` (or undefined) means "global / cross-tenant" — used
 *     mostly for shared/marketplace packs.
 *   • A real tenantId means "this overlay only fires for that
 *     tenant's requests". TenantContext supplies the active tenant
 *     during request handling.
 */
import { logger } from '@buildlish/core'

interface LabelKey   { tenantId: string | null; key: string; locale?: string }
interface MenuFilter { tenantId: string | null; menuCode: string }
interface ViewHide   { tenantId: string | null; viewId: string; field: string }

class CustomizationRegistry {
  // Label overrides — keyed by `${tenantId ?? '_global'}::${locale ?? '_any'}::${key}`
  private labels = new Map<string, string>()

  // Hidden menu codes — set of `${tenantId ?? '_global'}::${menuCode}`
  private hiddenMenus = new Set<string>()

  // Hidden view fields — set of `${tenantId ?? '_global'}::${viewId}::${field}`
  private hiddenFields = new Set<string>()

  // Renamed menus — `${tenantId ?? '_global'}::${menuCode}` → name
  private menuRelabels = new Map<string, string>()

  // ── Mutators (called by CustomizationApplier) ────────────────────

  setLabel(k: LabelKey, value: string): void {
    this.labels.set(this.labelKey(k), value)
  }

  hideMenu(tenantId: string | null, menuCode: string): void {
    this.hiddenMenus.add(`${tenantId ?? '_global'}::${menuCode}`)
  }

  relabelMenu(tenantId: string | null, menuCode: string, name: string): void {
    this.menuRelabels.set(`${tenantId ?? '_global'}::${menuCode}`, name)
  }

  hideViewField(tenantId: string | null, viewId: string, field: string): void {
    this.hiddenFields.add(`${tenantId ?? '_global'}::${viewId}::${field}`)
  }

  /** Wipe everything for a given pack-apply cycle (called before reapply). */
  reset(): void {
    this.labels.clear()
    this.hiddenMenus.clear()
    this.hiddenFields.clear()
    this.menuRelabels.clear()
  }

  // ── Lookups (called from view enricher / label resolver / menu filter) ──

  /**
   * Resolve a label override with this priority:
   *   tenant+locale → tenant+_any → _global+locale → _global+_any → undefined
   * Letting the resolver fall through to undefined keeps default i18n
   * keys working when no override has been registered.
   */
  resolveLabel(tenantId: string | null | undefined, key: string, locale?: string): string | undefined {
    const tid = tenantId ?? null
    return (
      this.labels.get(this.labelKey({ tenantId: tid,  key, locale })) ??
      this.labels.get(this.labelKey({ tenantId: tid,  key })) ??
      this.labels.get(this.labelKey({ tenantId: null, key, locale })) ??
      this.labels.get(this.labelKey({ tenantId: null, key }))
    )
  }

  isMenuHidden(tenantId: string | null | undefined, menuCode: string): boolean {
    return (
      this.hiddenMenus.has(`${tenantId ?? '_global'}::${menuCode}`) ||
      this.hiddenMenus.has(`_global::${menuCode}`)
    )
  }

  getMenuLabel(tenantId: string | null | undefined, menuCode: string): string | undefined {
    return (
      this.menuRelabels.get(`${tenantId ?? '_global'}::${menuCode}`) ??
      this.menuRelabels.get(`_global::${menuCode}`)
    )
  }

  isFieldHidden(tenantId: string | null | undefined, viewId: string, field: string): boolean {
    return (
      this.hiddenFields.has(`${tenantId ?? '_global'}::${viewId}::${field}`) ||
      this.hiddenFields.has(`_global::${viewId}::${field}`)
    )
  }

  /** Diagnostic — useful for the Studio UI and for confirming Studio diffs match runtime. */
  snapshot(): { labels: number; hiddenMenus: number; hiddenFields: number; menuRelabels: number } {
    return {
      labels: this.labels.size,
      hiddenMenus: this.hiddenMenus.size,
      hiddenFields: this.hiddenFields.size,
      menuRelabels: this.menuRelabels.size,
    }
  }

  // ── helpers ──

  private labelKey(k: LabelKey): string {
    return `${k.tenantId ?? '_global'}::${k.locale ?? '_any'}::${k.key}`
  }
}

// Process singleton — fed by CustomizationApplier; read by consumers.
// Use Symbol.for so the duplicate-module-instance hazard we hit with
// ModelRegistry doesn't bite again if the customization module is
// resolved through two paths.
const REGISTRY_KEY = Symbol.for('@buildlish/customization.Registry')
type GlobalWithRegistry = typeof globalThis & { [REGISTRY_KEY]?: CustomizationRegistry }
const __g = globalThis as GlobalWithRegistry
export const customizationRegistry: CustomizationRegistry =
  __g[REGISTRY_KEY] ?? (__g[REGISTRY_KEY] = new CustomizationRegistry())

// Re-export the type for consumers that want the interface.
export type { CustomizationRegistry }

// Debug helper — handy when wiring Studio diffs.
export function logRegistrySnapshot(): void {
  logger.info('[customization] registry snapshot', customizationRegistry.snapshot())
}
