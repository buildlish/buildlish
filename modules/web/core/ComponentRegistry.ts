import { ComponentType } from 'react'

/**
 * ComponentRegistry — Unified system for overriding, extending, and injecting
 * UI components anywhere in the Buildlish frontend.
 *
 * ## Component Keys (hierarchical, dot-separated)
 *
 *   view.list           — the ListView component
 *   view.form           — the FormView component
 *   view.kanban         — the KanbanView component
 *   view.form.header    — the form header section
 *   view.form.sidebar   — the form sidebar
 *   view.list.toolbar   — the list toolbar
 *   layout.header       — the AppShell header bar
 *   layout.sidebar      — the AppShell sidebar
 *   field.string        — StringField component
 *   field.many2one      — Many2OneField component
 *
 * ## Scoped Overrides (key:model)
 *
 *   view.list:crm_leads        — override ListView only for crm_leads model
 *   view.form.header:Company   — override form header only for Company model
 *   field.string:crm_leads     — override StringField only in crm_leads views
 *
 * ## Usage from modules:
 *
 *   // Override ListView globally
 *   ComponentRegistry.override('view.list', MyCustomListView)
 *
 *   // Override form header only for CRM leads
 *   ComponentRegistry.override('view.form.header:crm_leads', LeadFormHeader)
 *
 *   // Extend (wrap) the existing FormView
 *   ComponentRegistry.extend('view.form', (Original) => {
 *     return (props) => (
 *       <div className="my-wrapper">
 *         <Original {...props} />
 *       </div>
 *     )
 *   })
 *
 *   // Inject a component into a named slot
 *   ComponentRegistry.slot('form.header.actions', MyButton, { priority: 10 })
 *   ComponentRegistry.slot('form.header.actions:crm_leads', LeadButton)
 *
 *   // Resolve at render time
 *   const ListComp = ComponentRegistry.resolve('view.list', { model: 'crm_leads' })
 *   const slots = ComponentRegistry.resolveSlot('form.header.actions', { model: 'Company' })
 */

// ── Types ──────────────────────────────────────────────────────────────

export interface ComponentEntry {
  component: ComponentType<any>
  priority: number
  module?: string
}

export interface SlotEntry {
  component: ComponentType<any>
  priority: number
  module?: string
}

export interface ExtendEntry {
  wrapper: (Original: ComponentType<any>) => ComponentType<any>
  priority: number
  module?: string
}

export interface ResolveContext {
  model?: string
  viewType?: string
  viewId?: string
  [key: string]: any
}

// ── Internal key helpers ───────────────────────────────────────────────

/** Build scoped key */
function scopedKey(base: string, scope: string): string {
  return `${base}:${scope}`
}

// ── Registry ───────────────────────────────────────────────────────────

class _ComponentRegistry {
  /** Overrides: key → entry (highest priority wins) */
  private overrides = new Map<string, ComponentEntry[]>()

  /** Defaults: key → component (built-in, lowest priority) */
  private defaults = new Map<string, ComponentType<any>>()

  /** Extend wrappers: key → HOC chain */
  private extensions = new Map<string, ExtendEntry[]>()

  /** Slots: slotName → injected components */
  private slots = new Map<string, SlotEntry[]>()

  // ── Register defaults (called once at boot) ─────────────────────────

  /**
   * Register a default (built-in) component for a key.
   * Defaults have the lowest priority — any override wins.
   */
  registerDefault(key: string, component: ComponentType<any>): void {
    this.defaults.set(key, component)
  }

  // ── Override ────────────────────────────────────────────────────────

  /**
   * Override a component. Higher priority wins.
   * Use scoped keys for model-specific overrides: `view.list:crm_leads`
   */
  override(
    key: string,
    component: ComponentType<any>,
    options?: { priority?: number; module?: string },
  ): void {
    const entry: ComponentEntry = {
      component,
      priority: options?.priority ?? 10,
      module: options?.module,
    }

    if (!this.overrides.has(key)) {
      this.overrides.set(key, [])
    }
    const list = this.overrides.get(key)!
    list.push(entry)
    list.sort((a, b) => b.priority - a.priority)
  }

  // ── Extend (HOC wrapping) ──────────────────────────────────────────

  /**
   * Wrap an existing component with a Higher-Order Component.
   * Multiple extensions compose: first registered wraps innermost.
   *
   * ```ts
   * ComponentRegistry.extend('view.form', (Original) => {
   *   return (props) => <div className="my-wrapper"><Original {...props} /></div>
   * })
   * ```
   */
  extend(
    key: string,
    wrapper: (Original: ComponentType<any>) => ComponentType<any>,
    options?: { priority?: number; module?: string },
  ): void {
    const entry: ExtendEntry = {
      wrapper,
      priority: options?.priority ?? 10,
      module: options?.module,
    }

    if (!this.extensions.has(key)) {
      this.extensions.set(key, [])
    }
    const list = this.extensions.get(key)!
    list.push(entry)
    // Lower priority wraps first (innermost), higher priority wraps last (outermost)
    list.sort((a, b) => a.priority - b.priority)
  }

  // ── Slots (injection points) ───────────────────────────────────────

  /**
   * Inject a component into a named slot.
   * Slots render multiple components in priority order.
   *
   * ```ts
   * ComponentRegistry.slot('form.actions', MyActionButton, { priority: 20 })
   * ComponentRegistry.slot('form.actions:crm_leads', LeadSpecificButton)
   * ```
   */
  slot(
    slotName: string,
    component: ComponentType<any>,
    options?: { priority?: number; module?: string },
  ): void {
    const entry: SlotEntry = {
      component,
      priority: options?.priority ?? 10,
      module: options?.module,
    }

    if (!this.slots.has(slotName)) {
      this.slots.set(slotName, [])
    }
    const list = this.slots.get(slotName)!
    list.push(entry)
    list.sort((a, b) => a.priority - b.priority)
  }

  // ── Resolve ────────────────────────────────────────────────────────

  /**
   * Resolve a component by key with optional context.
   *
   * Resolution order:
   *   1. Scoped override (`view.list:crm_leads`) — highest priority
   *   2. Global override (`view.list`)
   *   3. Default (`view.list`)
   *
   * After resolving base, applies all `extend()` wrappers in order.
   */
  resolve(key: string, context?: ResolveContext): ComponentType<any> | undefined {
    let component: ComponentType<any> | undefined

    // 1. Try scoped override (model-specific)
    if (context?.model) {
      const scoped = scopedKey(key, context.model)
      const scopedOverrides = this.overrides.get(scoped)
      if (scopedOverrides && scopedOverrides.length > 0) {
        component = scopedOverrides[0]!.component
      }
    }

    // 2. Try global override
    if (!component) {
      const globalOverrides = this.overrides.get(key)
      if (globalOverrides && globalOverrides.length > 0) {
        component = globalOverrides[0]!.component
      }
    }

    // 3. Fall back to default
    if (!component) {
      component = this.defaults.get(key)
    }

    if (!component) return undefined

    // 4. Apply extensions (scoped first, then global)
    const globalExts = this.extensions.get(key) || []
    const scopedExts = context?.model
      ? this.extensions.get(scopedKey(key, context.model)) || []
      : []

    // Merge and sort by priority
    const allExts = [...globalExts, ...scopedExts].sort(
      (a, b) => a.priority - b.priority,
    )

    for (const ext of allExts) {
      component = ext.wrapper(component)
    }

    return component
  }

  /**
   * Resolve all components injected into a named slot.
   * Returns components in priority order (ascending).
   *
   * Merges: scoped slot entries + global slot entries, deduped.
   */
  resolveSlot(slotName: string, context?: ResolveContext): ComponentType<any>[] {
    const global = this.slots.get(slotName) || []
    const scoped = context?.model
      ? this.slots.get(scopedKey(slotName, context.model)) || []
      : []

    // Merge scoped + global, sorted by priority
    const merged = [...global, ...scoped].sort(
      (a, b) => a.priority - b.priority,
    )

    return merged.map((e) => e.component)
  }

  // ── Query ──────────────────────────────────────────────────────────

  /** Check if a key has any override or default registered */
  has(key: string, context?: ResolveContext): boolean {
    if (context?.model) {
      const scoped = scopedKey(key, context.model)
      if (this.overrides.has(scoped)) return true
    }
    return this.overrides.has(key) || this.defaults.has(key)
  }

  /**
   * Check if a key has an explicit override (not just a default).
   * Useful to determine if a module has customized a component
   * vs. using the built-in default.
   */
  hasOverride(key: string, context?: ResolveContext): boolean {
    if (context?.model) {
      const scoped = scopedKey(key, context.model)
      const scopedOverrides = this.overrides.get(scoped)
      if (scopedOverrides && scopedOverrides.length > 0) return true
    }
    const globalOverrides = this.overrides.get(key)
    return !!globalOverrides && globalOverrides.length > 0
  }

  /** List all registered keys (for dev tools / debugging) */
  listKeys(): string[] {
    const keys = new Set<string>()
    for (const k of this.defaults.keys()) keys.add(k)
    for (const k of this.overrides.keys()) keys.add(k)
    for (const k of this.extensions.keys()) keys.add(k)
    for (const k of this.slots.keys()) keys.add(k)
    return Array.from(keys).sort()
  }

  /** List all slot names */
  listSlots(): string[] {
    return Array.from(this.slots.keys()).sort()
  }

  /** Get debug info for a key */
  inspect(key: string): {
    default: boolean
    overrides: number
    extensions: number
    slots: number
  } {
    return {
      default: this.defaults.has(key),
      overrides: (this.overrides.get(key) || []).length,
      extensions: (this.extensions.get(key) || []).length,
      slots: (this.slots.get(key) || []).length,
    }
  }

  /** Get full debug info for all registered keys (for Component Inspector) */
  inspectAll(): Array<{
    key: string
    category: string
    hasDefault: boolean
    overrides: Array<{ module?: string; priority: number }>
    extensions: Array<{ module?: string; priority: number }>
    slotEntries: Array<{ module?: string; priority: number }>
  }> {
    const allKeys = this.listKeys()
    return allKeys.map((key) => {
      const category = key.split('.')[0] || 'other'
      return {
        key,
        category,
        hasDefault: this.defaults.has(key),
        overrides: (this.overrides.get(key) || []).map((e) => ({ module: e.module, priority: e.priority })),
        extensions: (this.extensions.get(key) || []).map((e) => ({ module: e.module, priority: e.priority })),
        slotEntries: (this.slots.get(key) || []).map((e) => ({ module: e.module, priority: e.priority })),
      }
    })
  }

  // ── Reset (for testing) ────────────────────────────────────────────

  reset(): void {
    this.overrides.clear()
    this.extensions.clear()
    this.slots.clear()
    // NOTE: defaults are NOT cleared — they're set once at boot
  }

  resetAll(): void {
    this.overrides.clear()
    this.extensions.clear()
    this.slots.clear()
    this.defaults.clear()
  }
}

/** Singleton instance */
export const ComponentRegistry = new _ComponentRegistry()

// ── Well-known keys (constants for discoverability) ──────────────────

export const ComponentKeys = {
  // ── App-level (root) components ──────────────────────────────────
  APP_SHELL: 'app.shell',
  APP_LOGIN: 'app.login',
  APP_SETUP: 'app.setup',
  APP_LAUNCHER: 'app.launcher',
  APP_LOADER: 'app.loader',

  // ── View types ───────────────────────────────────────────────────
  VIEW_LIST: 'view.list',
  VIEW_FORM: 'view.form',
  VIEW_KANBAN: 'view.kanban',
  VIEW_CALENDAR: 'view.calendar',
  VIEW_DASHBOARD: 'view.dashboard',
  VIEW_TREE: 'view.tree',
  VIEW_GANTT: 'view.gantt',
  VIEW_PIVOT: 'view.pivot',
  VIEW_GALLERY: 'view.gallery',
  VIEW_GRAPH: 'view.graph',
  VIEW_MAP: 'view.map',
  VIEW_ACTIVITY: 'view.activity',
  VIEW_SEARCH: 'view.search',
  VIEW_REPORT: 'view.report',

  // ── Layout ───────────────────────────────────────────────────────
  LAYOUT_HEADER: 'layout.header',
  LAYOUT_SIDEBAR: 'layout.sidebar',
  LAYOUT_NAVIGATION: 'layout.navigation',
  LAYOUT_FOOTER: 'layout.footer',
  LAYOUT_BREADCRUMB: 'layout.breadcrumb',

  // ── Slots — named injection points ───────────────────────────────
  SLOT_HEADER_ACTIONS: 'slot.header.actions',
  SLOT_FORM_HEADER: 'slot.form.header',
  SLOT_FORM_ACTIONS: 'slot.form.actions',
  SLOT_FORM_SIDEBAR: 'slot.form.sidebar',
  SLOT_FORM_FOOTER: 'slot.form.footer',
  SLOT_FORM_TABS_BEFORE: 'slot.form.tabs.before',
  SLOT_FORM_TABS_AFTER: 'slot.form.tabs.after',
  SLOT_LIST_TOOLBAR: 'slot.list.toolbar',
  SLOT_LIST_BULK_ACTIONS: 'slot.list.bulk.actions',
  SLOT_LIST_ROW_ACTIONS: 'slot.list.row.actions',
  SLOT_SIDEBAR_TOP: 'slot.sidebar.top',
  SLOT_SIDEBAR_BOTTOM: 'slot.sidebar.bottom',
  SLOT_LOGIN_HEADER: 'slot.login.header',
  SLOT_LOGIN_FOOTER: 'slot.login.footer',
  SLOT_LAUNCHER_HEADER: 'slot.launcher.header',
} as const
