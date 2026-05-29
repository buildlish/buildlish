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
 * ## Persona-scoped Overrides (key:model:persona:code)
 *
 *   view.list:projects:persona:sales_manager
 *     — override the projects list only when the active persona is
 *       sales_manager
 *   view.form.header:projects:persona:dealer
 *     — override the projects form header only for the dealer persona
 *   layout.sidebar:persona:customer
 *     — model-less persona scoping is supported via `:persona:<code>`
 *       suffix on the bare base key
 *
 *   Resolution order (most specific first):
 *     1. base + model + persona  (view.list:projects:persona:sales_manager)
 *     2. base + persona          (view.list:persona:sales_manager)
 *     3. base + model            (view.list:projects)
 *     4. base                    (view.list)
 *     5. default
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
  /** Active persona code (typically from TenantContext / req.user.personaCode).
   *  Adds a 3rd scope segment so modules can override per persona without
   *  branching at render time. */
  persona?: string
  /** Active Surface key (admin / portal / website / custom). When set,
   *  candidateKeys() yields `<base>:surface:<key>` first so a surface
   *  override beats a persona override beats a model override beats the
   *  global default. This is how the same engine renders a different
   *  login screen for the customer portal vs the admin panel without
   *  per-surface forks of the routing code. */
  surface?: string
  [key: string]: any
}

// ── Internal key helpers ───────────────────────────────────────────────

/** Build scoped key: base[:model][:persona:<code>] */
function scopedKey(base: string, scope: string): string {
  return `${base}:${scope}`
}

/** Build a persona-scoped key. When model is provided, persona becomes a
 *  third segment so `view.list:projects:persona:dealer` is distinct from
 *  `view.list:persona:dealer`. */
function personaKey(base: string, persona: string, model?: string): string {
  if (model) return `${base}:${model}:persona:${persona}`
  return `${base}:persona:${persona}`
}

/** Build a surface-scoped key: `<base>:surface:<key>`. Mirrors personaKey. */
function surfaceKey(base: string, surface: string, model?: string): string {
  if (model) return `${base}:${model}:surface:${surface}`
  return `${base}:surface:${surface}`
}

/** Yield candidate lookup keys for a base key + context, most specific first.
 *  Callers iterate and stop on the first hit.
 *
 *  Order (most specific → most generic):
 *    1. surface + model
 *    2. surface alone
 *    3. persona + model
 *    4. persona alone
 *    5. model alone
 *    6. base
 *
 *  Surface beats persona because a tenant who has registered a custom
 *  login for their `portal` surface expects it to render regardless of
 *  the visitor's persona.
 */
function* candidateKeys(base: string, context?: ResolveContext): Generator<string> {
  if (context?.surface && context?.model) yield surfaceKey(base, context.surface, context.model)
  if (context?.surface) yield surfaceKey(base, context.surface)
  if (context?.persona && context?.model) yield personaKey(base, context.persona, context.model)
  if (context?.persona) yield personaKey(base, context.persona)
  if (context?.model) yield scopedKey(base, context.model)
  yield base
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
   * Resolution order (first hit wins):
   *   1. `key:model:persona:<code>` — model + persona
   *   2. `key:persona:<code>`       — persona alone
   *   3. `key:model`                — model alone
   *   4. `key`                      — global override
   *   5. Default                    — built-in fallback
   *
   * After resolving base, applies all `extend()` wrappers in order
   * (innermost = lowest priority). Wrappers from every candidate key
   * scope are composed so a per-persona wrapper layers cleanly on top
   * of a per-model wrapper.
   */
  resolve(key: string, context?: ResolveContext): ComponentType<any> | undefined {
    let component: ComponentType<any> | undefined

    for (const candidate of candidateKeys(key, context)) {
      const overrides = this.overrides.get(candidate)
      if (overrides && overrides.length > 0) {
        component = overrides[0]!.component
        break
      }
    }

    if (!component) component = this.defaults.get(key)
    if (!component) return undefined

    // Collect extensions from every candidate scope so persona-level
    // wrappers compose on top of model-level wrappers on top of global.
    const allExts: ExtendEntry[] = []
    for (const candidate of candidateKeys(key, context)) {
      const exts = this.extensions.get(candidate)
      if (exts) allExts.push(...exts)
    }
    allExts.sort((a, b) => a.priority - b.priority)

    for (const ext of allExts) {
      component = ext.wrapper(component)
    }

    return component
  }

  /**
   * Resolve all components injected into a named slot.
   * Returns components in priority order (ascending).
   *
   * Merges entries from every candidate key scope
   * (global, model, persona, model+persona) — deduped by component
   * reference so the same component registered at multiple scopes
   * still renders once.
   */
  resolveSlot(slotName: string, context?: ResolveContext): ComponentType<any>[] {
    const merged: SlotEntry[] = []
    for (const candidate of candidateKeys(slotName, context)) {
      const entries = this.slots.get(candidate)
      if (entries) merged.push(...entries)
    }
    merged.sort((a, b) => a.priority - b.priority)

    const seen = new Set<ComponentType<any>>()
    const out: ComponentType<any>[] = []
    for (const e of merged) {
      if (seen.has(e.component)) continue
      seen.add(e.component)
      out.push(e.component)
    }
    return out
  }

  // ── Query ──────────────────────────────────────────────────────────

  /** Check if a key has any override or default registered */
  has(key: string, context?: ResolveContext): boolean {
    for (const candidate of candidateKeys(key, context)) {
      if (candidate !== key && this.overrides.has(candidate)) return true
    }
    return this.overrides.has(key) || this.defaults.has(key)
  }

  /**
   * Check if a key has an explicit override (not just a default).
   * Useful to determine if a module has customized a component
   * vs. using the built-in default.
   */
  hasOverride(key: string, context?: ResolveContext): boolean {
    for (const candidate of candidateKeys(key, context)) {
      const entries = this.overrides.get(candidate)
      if (entries && entries.length > 0) return true
    }
    return false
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
