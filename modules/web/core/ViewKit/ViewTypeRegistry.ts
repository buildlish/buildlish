import type { ComponentType } from 'react'
import { ComponentRegistry } from '@/core/ComponentRegistry'

/**
 * ViewTypeRegistry — first-class registry for view types.
 *
 * Every view in Buildlish (list, kanban, form, calendar, gantt, …)
 * registers itself here. Modules ship new view types — bento,
 * timeline-3d, split-screen, whatever — by calling `registerViewType()`.
 * The shell's `<ActiveView>` primitive consumes the registry to pick a
 * component, and tooling (view-type pickers, the View Kit slot
 * inspector) reads the same registry for icons, labels, and
 * capabilities.
 *
 * Why a separate registry on top of ComponentRegistry:
 *   ComponentRegistry holds *components*. ViewTypeRegistry holds
 *   *view metadata* — the icon, label, capabilities (navigable?
 *   fillHeight? searchable?), and the slot vocabulary the view
 *   exposes. The two layers stay in sync because registering a view
 *   type ALSO calls ComponentRegistry.registerDefault under the hood,
 *   so legacy consumers keep working.
 *
 *   registerViewType({
 *     id: 'bento',
 *     label: 'Bento',
 *     icon: 'grid-3x3',
 *     component: BentoView,
 *     capabilities: { searchable: true, fillHeight: false },
 *     slots: ['toolbar.left', 'toolbar.right', 'card.body', 'empty'],
 *   })
 *
 * Two id forms are accepted on read for ergonomics:
 *   - 'list'        → looked up as 'list'
 *   - 'view.list'   → looked up as 'list' (the `view.` prefix is stripped)
 * The registry stores canonical short ids only.
 */

export interface ViewTypeCapabilities {
  /** Clicking an entry navigates to a form view (list/kanban/calendar/gantt/…). */
  navigable?: boolean
  /** Fill the parent's height — no inner page padding. (kanban, calendar, gantt, map) */
  fillHeight?: boolean
  /** View shows the search + filter bar. */
  searchable?: boolean
  /** Supports record creation from inside the view. */
  supportsCreate?: boolean
  /** Supports record editing. */
  supportsEdit?: boolean
  /** Supports record deletion. */
  supportsDelete?: boolean
  /** Whether this type can appear as a default landing view for a model. */
  canBeDefault?: boolean
}

export interface ViewTypeRegistration {
  /** Short id ('list', 'kanban', 'form', 'bento', …). */
  id: string
  /** Visible label — the source for the workbench tabs. */
  label: string
  /** Optional icon — Lucide component or a string name. */
  icon?: string
  /** The React component implementing the view. */
  component: ComponentType<any>
  /** Per-type capabilities. */
  capabilities?: ViewTypeCapabilities
  /** Documented slot names this view exposes — drives the slot inspector
   *  in Studio and lets modules reason about what they can override. */
  slots?: string[]
  /** Module that registered this view. */
  module?: string
  /** Optional ordering when listed (lower wins). Defaults to 100. */
  sequence?: number
  /** Optional gate — return false to hide from pickers but keep
   *  rendering when the type is explicitly requested. */
  visibility?: (ctx: { personaCode?: string | null; model?: string }) => boolean
}

/** Strip the optional `view.` prefix from a view id for canonical lookup. */
export function canonicalViewId(id: string): string {
  return id.startsWith('view.') ? id.slice(5) : id
}

class _ViewTypeRegistry {
  private types = new Map<string, ViewTypeRegistration>()

  /**
   * Register (or replace) a view type. Also mirrors the registration
   * into ComponentRegistry under `view.{id}` so the legacy
   * ViewRenderer + every existing override path keep working.
   */
  register(reg: ViewTypeRegistration): void {
    const id = canonicalViewId(reg.id)
    this.types.set(id, { ...reg, id })
    ComponentRegistry.registerDefault(`view.${id}`, reg.component)
  }

  /** Bulk register a set of view types. */
  registerAll(regs: ViewTypeRegistration[]): void {
    for (const r of regs) this.register(r)
  }

  /** Remove a view type. Note: this does NOT remove the underlying
   *  ComponentRegistry default — that requires a registry reset. */
  unregister(id: string): boolean {
    return this.types.delete(canonicalViewId(id))
  }

  /** Look up a registration by id. Accepts both 'list' and 'view.list'. */
  get(id: string): ViewTypeRegistration | undefined {
    return this.types.get(canonicalViewId(id))
  }

  has(id: string): boolean {
    return this.types.has(canonicalViewId(id))
  }

  /** All registrations, optionally filtered + sorted by sequence. */
  all(opts: { visible?: boolean; ctx?: { personaCode?: string | null; model?: string } } = {}): ViewTypeRegistration[] {
    const list = Array.from(this.types.values()).sort(
      (a, b) => (a.sequence ?? 100) - (b.sequence ?? 100),
    )
    if (opts.visible === false) return list
    return list.filter((r) => (r.visibility ? r.visibility(opts.ctx || {}) : true))
  }

  /** Capability lookup. Returns false when the view type is unregistered
   *  rather than throwing — callers usually just want a boolean gate. */
  hasCapability(id: string, cap: keyof ViewTypeCapabilities): boolean {
    return !!this.get(id)?.capabilities?.[cap]
  }

  /** Reset — test-only. */
  reset(): void {
    this.types.clear()
  }
}

export const ViewTypeRegistry = new _ViewTypeRegistry()

/** Public SDK alias — the API surface third-party modules see. */
export const registerViewType = (reg: ViewTypeRegistration) => ViewTypeRegistry.register(reg)
