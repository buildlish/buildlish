/**
 * ActionRegistry — named, invocable units of behaviour. Buttons,
 * menus, keyboard shortcuts and registered overlays all converge on
 * the same primitive:
 *
 *   Action.run('contact.duplicate', { id })
 *   Action.run('invoice.send-ai-reminder', { invoiceId })
 *
 * An action's `run` handler is free to:
 *   - call an API,
 *   - open an overlay (`Overlay.open('confirm-delete', ...)`),
 *   - dispatch redux/zustand updates,
 *   - chain another action,
 *   - return a value for the caller to use.
 *
 * Actions are discoverable so the action toolbar, command palette and
 * keyboard-shortcut layer can list them.
 */

import { Overlay } from '../overlay/OverlayController'

export interface ActionContext {
  /** Optional model name when fired from a view. */
  model?: string
  /** Selected record ids when fired from a list/kanban toolbar. */
  ids?: string[]
  /** Arbitrary args passed by the caller. */
  args?: Record<string, any>
  /** Auth token, populated by Action.run if not provided. */
  token?: string
}

export interface ActionDefinition {
  /** Stable id — `<module>.<verb>` is conventional. */
  id: string
  /** Label shown in toolbars / menus / command palette. */
  label: string
  /** Lucide icon name. */
  icon?: string
  /** Optional keyboard shortcut (e.g. 'mod+shift+d'). */
  shortcut?: string
  /** Tooltip / description shown in the command palette. */
  description?: string
  /** Group label for the command palette (e.g. 'Contacts', 'System'). */
  group?: string
  /** Per-model scoping — when set, only listed in toolbars for these models. */
  models?: string[]
  /** Visibility predicate — return false to hide the action in toolbars. */
  visible?: (ctx: ActionContext) => boolean
  /** The handler. Throw to abort with an error toast. Return a value to
   *  let the caller use it. */
  run: (ctx: ActionContext) => Promise<any> | any
}

class _ActionRegistry {
  private byId = new Map<string, ActionDefinition>()

  register(def: ActionDefinition): void {
    if (this.byId.has(def.id)) {
      console.warn(`[ActionRegistry] Overwriting existing action "${def.id}"`)
    }
    this.byId.set(def.id, def)
  }

  get(id: string): ActionDefinition | undefined {
    return this.byId.get(id)
  }

  has(id: string): boolean {
    return this.byId.has(id)
  }

  list(opts: { model?: string; ctx?: ActionContext } = {}): ActionDefinition[] {
    const all = Array.from(this.byId.values())
    return all.filter((a) => {
      if (opts.model && a.models && !a.models.includes(opts.model)) return false
      if (a.visible && !a.visible(opts.ctx || {})) return false
      return true
    })
  }

  /**
   * Fire an action by id. The fallback for "I don't know this id" is to
   * open an overlay with the same id — convenient when an action is
   * really just "open this wizard/dialog".
   */
  async run<T = any>(id: string, ctx: ActionContext = {}): Promise<T> {
    const def = this.byId.get(id)
    if (def) return def.run(ctx)

    // Convention: if no action with this id exists but an overlay does,
    // treat the action as "open that overlay". Lets a button author just
    // write `Action.run('quick-contact')` without registering a wrapper.
    return Overlay.open<T>(id, ctx.args || {})
  }
}

export const Action = new _ActionRegistry()
