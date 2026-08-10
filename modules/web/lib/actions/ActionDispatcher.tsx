/**
 * ActionDispatcher — the single place that decides what happens when
 * a menu item is opened.
 *
 * The legacy model said "menus have a `view_type` and a `model` —
 * render a list/form/kanban." That was fine while every destination
 * was a model view, but the platform now exposes URLs, custom React
 * pages, server functions, reports, and wizards — all reachable from
 * menus. Forking the AppShellContent switch every time we add another
 * surface scales badly.
 *
 * This module replaces the inline switch with a registry. Each action
 * kind (`view` / `url` / `page` / `function` / `report` / `wizard` /
 * …whatever a module ships) registers a handler that returns either:
 *
 *   - a React node — the renderer drops it into the main area
 *   - `null` — the handler performed a side-effect (window.open, modal
 *     toggle, etc.) and there is nothing to render
 *
 * MenuItem keeps its flat-field shape for now (`action_type`, `url`,
 * `model`, `view_type`, `metadata.component`); the dispatcher reads
 * them and normalises into a `DispatchResult`. Migrating MenuItem
 * to a discriminated union later is a separate cleanup; this file
 * is the seam that lets that migration happen without touching call
 * sites.
 *
 * Modules add new action kinds at boot:
 *
 *   ActionDispatcher.register({
 *     name: 'approval_wizard',
 *     canHandle: (m) => m.action_type === 'wizard' && m.metadata?.wizardKind === 'approval',
 *     dispatch: (m, ctx) => <ApprovalWizard menuItem={m} {...ctx} />,
 *   })
 *
 * The `canHandle` predicate is checked in registration order; the
 * first match wins. Built-ins are appended last so a module's custom
 * handler always pre-empts the default.
 */

import React, { type ReactNode } from 'react'
import type { MenuItem } from '@/stores/navigation'
import { getPage } from '@/lib/pageRegistry'
import { ViewRenderer } from '@/components/views/ViewRenderer'

export interface DispatchContext {
  token: string
  user: any
  /** Translation helper from the surrounding shell. */
  t: (key: string) => string
}

export interface ActionHandler {
  /** Stable identifier — exposed by `list()` for debugging + the
   *  dev panel. Modules pick something descriptive. */
  name: string
  /** Returns true when this handler wants to take the menu. The
   *  registry walks handlers in registration order, first true wins. */
  canHandle: (item: MenuItem) => boolean
  /** Render something or trigger a side-effect. Return `null` when
   *  the handler is fully side-effecting (e.g. opened a new tab). */
  dispatch: (item: MenuItem, ctx: DispatchContext) => ReactNode | null
}

export class ActionDispatcher {
  private static handlers: ActionHandler[] = []
  // Custom handlers register *before* the built-ins so a module can
  // pre-empt the default `view` / `url` behaviour. Built-ins are
  // appended once on first dispatch.
  private static builtinsLoaded = false

  static register(handler: ActionHandler): void {
    // Insert custom handlers at the front so they shadow built-ins.
    // De-dupe by name so a hot-reload doesn't accumulate copies.
    this.handlers = this.handlers.filter(h => h.name !== handler.name)
    this.handlers.unshift(handler)
  }

  static registerMany(handlers: ActionHandler[]): void {
    for (const h of handlers) this.register(h)
  }

  /** True when the dispatcher knows how to handle the menu — used by
   *  `navigateToApp`'s first-leaf picker to skip dead-end group rows. */
  static canDispatch(item: MenuItem | undefined | null): boolean {
    if (!item) return false
    this.ensureBuiltins()
    return this.handlers.some(h => h.canHandle(item))
  }

  /** Resolve + run the matching handler. Returns the renderable (or
   *  null when fully side-effecting). Returns `undefined` when no
   *  handler matched — the caller picks the empty-state fallback. */
  static dispatch(item: MenuItem, ctx: DispatchContext): ReactNode | null | undefined {
    this.ensureBuiltins()
    for (const h of this.handlers) {
      if (h.canHandle(item)) return h.dispatch(item, ctx)
    }
    return undefined
  }

  /** Diagnostic — listed in the dev panel so engineers can see which
   *  modules contributed which handlers. */
  static list(): Array<{ name: string }> {
    this.ensureBuiltins()
    return this.handlers.map(h => ({ name: h.name }))
  }

  // ── Built-ins ──
  //
  // Loaded lazily on first dispatch so test environments + custom
  // registrations from module-init code run before the defaults
  // settle. Re-registration is idempotent thanks to the `name`-keyed
  // de-dupe in `register`.

  private static ensureBuiltins(): void {
    if (this.builtinsLoaded) return
    this.builtinsLoaded = true
    // Appended at the *bottom* of the list so module-registered
    // handlers (which front-loaded themselves) still win.
    for (const h of BUILTINS) {
      if (!this.handlers.some(x => x.name === h.name)) {
        this.handlers.push(h)
      }
    }
  }
}

// ── Built-in handlers ──
//
// Kept in this file so the dispatcher has a useful default catalog
// even without any module registrations. The renderers themselves are
// thin — they delegate to the existing UI primitives (ViewRenderer,
// pageRegistry) rather than reinventing them.

const BUILTINS: ActionHandler[] = [
  // 1) Custom React page bound by name in `metadata.component`. Used
  // by settings panels + module-specific landing screens.
  {
    name: 'page',
    canHandle: (m) => !!m.metadata?.component,
    dispatch: (m, ctx) => {
      const Page = getPage(m.metadata!.component as string)
      if (!Page) return null
      return <Page token={ctx.token} user={ctx.user} />
    },
  },

  // 2) URL — opens in a new tab by default (Odoo-style target). Pure
  // side-effect, returns null.
  {
    name: 'url',
    canHandle: (m) => m.action_type === 'url' && !!m.url,
    dispatch: (m) => {
      const target = m.target || '_blank'
      if (typeof window === 'undefined') return null
      if (target === '_blank') window.open(m.url!, '_blank')
      else window.location.href = m.url!
      return null
    },
  },

  // 3) View — the legacy default. Anything with a `model` resolves
  // here. ViewRenderer reads `viewType` + optional `viewId`.
  {
    name: 'view',
    canHandle: (m) => !!m.model,
    dispatch: (m, ctx) => (
      <ViewRenderer
        model={m.model!}
        viewType={m.view_type || 'list'}
        viewId={m.view_id}
        token={ctx.token}
      />
    ),
  },

  // 4) Function / report / wizard — declared in MenuItem.action_type
  // but no concrete renderer yet. Stubs render a clear "this kind of
  // action isn't wired yet" message so missing implementations are
  // visible in the UI instead of silently 404'ing.
  {
    name: 'function-placeholder',
    canHandle: (m) => m.action_type === 'function',
    dispatch: (m, ctx) => <UnwiredKindNotice kind="function" item={m} ctx={ctx} />,
  },
  {
    name: 'report-placeholder',
    canHandle: (m) => m.action_type === 'report',
    dispatch: (m, ctx) => <UnwiredKindNotice kind="report" item={m} ctx={ctx} />,
  },
  {
    name: 'wizard-placeholder',
    canHandle: (m) => m.action_type === 'wizard',
    dispatch: (m, ctx) => <UnwiredKindNotice kind="wizard" item={m} ctx={ctx} />,
  },
]

/**
 * Empty-state shown when a menu declares an action kind no handler
 * has been registered for. Surfacing this in the UI (instead of a
 * silent 404 or blank canvas) is the fastest way to spot a missing
 * module wire-up during dev.
 */
function UnwiredKindNotice({
  kind, item, ctx,
}: { kind: string; item: MenuItem; ctx: DispatchContext }): React.ReactElement {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="text-center max-w-md p-6">
        <h2 className="text-lg font-semibold text-foreground mb-2">
          {ctx.t(item.name || item.code)}
        </h2>
        <p className="text-sm text-muted-foreground">
          No handler registered for action kind <code>"{kind}"</code>. A module
          can wire it up via <code>ActionDispatcher.register()</code>.
        </p>
      </div>
    </div>
  )
}
