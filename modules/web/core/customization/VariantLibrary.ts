/**
 * VariantLibrary — the registry of pre-built component variants users can
 * swap in via the CustomizationPanel.
 *
 * Modules register variants on boot:
 *
 *   VariantLibrary.register({
 *     id: 'view.list.compact',
 *     componentKey: 'view.list',
 *     name: 'Compact',
 *     description: 'High-density rows with smaller padding.',
 *     tags: ['compact', 'dense'],
 *     component: CompactListView,
 *   })
 *
 * The CustomizationPanel queries by componentKey to show the user every
 * variant available for that slot.
 */
import type { ComponentVariant } from './types'

class _VariantLibrary {
  private byId = new Map<string, ComponentVariant>()
  private byKey = new Map<string, ComponentVariant[]>()
  private customComponents = new Map<string, React.ComponentType<any>>()

  /** Register a new variant */
  register(variant: ComponentVariant): void {
    this.byId.set(variant.id, variant)
    if (!this.byKey.has(variant.componentKey)) {
      this.byKey.set(variant.componentKey, [])
    }
    const list = this.byKey.get(variant.componentKey)!
    // Replace if same ID exists
    const idx = list.findIndex((v) => v.id === variant.id)
    if (idx >= 0) list[idx] = variant
    else list.push(variant)
  }

  /** Register multiple variants in one call */
  registerMany(variants: ComponentVariant[]): void {
    for (const v of variants) this.register(v)
  }

  /**
   * Register a custom component that can be referenced from a manifest
   * via `customComponent: 'my-id'`. Use this for one-off custom components
   * built by tenants that don't fit a generic variant.
   */
  registerCustomComponent(id: string, component: React.ComponentType<any>): void {
    this.customComponents.set(id, component)
  }

  getCustomComponent(id: string): React.ComponentType<any> | undefined {
    return this.customComponents.get(id)
  }

  /** Get a variant by ID */
  get(id: string): ComponentVariant | undefined {
    return this.byId.get(id)
  }

  /** List all variants for a component key */
  listForKey(componentKey: string): ComponentVariant[] {
    return this.byKey.get(componentKey) || []
  }

  /** List all registered component keys that have at least one variant */
  listKeys(): string[] {
    return Array.from(this.byKey.keys()).sort()
  }

  /** List every variant (for the gallery / search) */
  listAll(): ComponentVariant[] {
    return Array.from(this.byId.values())
  }

  /** Clear everything (for testing) */
  reset(): void {
    this.byId.clear()
    this.byKey.clear()
    this.customComponents.clear()
  }
}

export const VariantLibrary = new _VariantLibrary()
