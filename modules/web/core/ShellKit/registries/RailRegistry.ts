import type { ComponentType } from 'react'

/**
 * RailRegistry — the left-edge icon strip in shells that follow the
 * ClickUp / Linear / Notion triple-column pattern.
 *
 * Any module can register a top-level destination here. The `IconRail`
 * primitive walks the registry in `sequence` order, renders each as a
 * vertical button, and dispatches its `onActivate` (or routes to `href`)
 * when clicked.
 *
 * Items can optionally be gated by a `visibility` predicate so a module
 * can hide a rail entry from a persona without removing the registration.
 * Pair with `ComponentRegistry` slot overrides when you need richer
 * customisation than a single icon + label.
 *
 *   RailRegistry.register({
 *     id: 'planner',
 *     label: 'Planner',
 *     icon: Calendar,
 *     sequence: 20,
 *     href: '#/planner',
 *   })
 *
 * The `useRailItems()` hook returns the resolved, ordered, visible list
 * for the current request — primitives never read the raw map.
 */

export interface RailItemContext {
  /** Active persona code (from PersonaShellRegistry resolution). */
  personaCode?: string | null
  /** Whatever the host wants to pass — feature flags, role, etc. */
  [key: string]: any
}

export interface RailItem {
  /** Stable identifier — also used as the active-state key. */
  id: string
  /** Visible label. */
  label: string
  /** Lucide icon component OR a string name (resolved against lucide). */
  icon: ComponentType<{ className?: string; size?: number }> | string
  /** Optional badge — string or number; the primitive decides shape. */
  badge?: string | number
  /** Ordering — lower numbers float to the top. Defaults to 100. */
  sequence?: number
  /** Optional gate. Return false to hide for this request. */
  visibility?: (ctx: RailItemContext) => boolean
  /** Click handler — fires before routing. Use this for stateful nav
   *  (e.g. open a panel) when you don't want a real href change. */
  onActivate?: (ctx: RailItemContext) => void
  /** Optional navigation target — full URL or in-app hash. */
  href?: string
  /** Optional grouping for primitives that render dividers between
   *  top items, middle items, and footer items. */
  slot?: 'top' | 'middle' | 'bottom'
  /** Module that registered this item — used by dev tooling. */
  module?: string
}

class _RailRegistry {
  private items = new Map<string, RailItem>()

  /** Register a rail item. Re-registering by id replaces the previous entry. */
  register(item: RailItem): void {
    this.items.set(item.id, item)
  }

  /** Remove a rail item by id. Returns true if anything was removed. */
  unregister(id: string): boolean {
    return this.items.delete(id)
  }

  /** Raw read — returns every registration regardless of visibility. */
  all(): RailItem[] {
    return Array.from(this.items.values())
  }

  /** Resolve the visible, ordered list for a given request context. */
  resolve(ctx: RailItemContext = {}): RailItem[] {
    return this.all()
      .filter((item) => (item.visibility ? item.visibility(ctx) : true))
      .sort((a, b) => (a.sequence ?? 100) - (b.sequence ?? 100))
  }

  has(id: string): boolean {
    return this.items.has(id)
  }

  /** Test-only reset. */
  reset(): void {
    this.items.clear()
  }
}

export const RailRegistry = new _RailRegistry()
