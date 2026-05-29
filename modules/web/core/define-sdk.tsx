/**
 * define-sdk — friendly authoring layer that wraps the underlying
 * registries (ComponentRegistry, ViewTypeRegistry, OverlayRegistry,
 * WizardRegistry, ActionRegistry) so module code reads like a config
 * file instead of a series of registry calls.
 *
 * No-limitation design — every extension point exposed by the platform
 * is reachable from this one module. Adding a new kind of extension
 * point means adding a new `defineX` here that targets the underlying
 * registry; existing modules don't need to know which registry is
 * involved.
 *
 * Mental model:
 *
 *   • Visible UI block in a view → defineSlot / defineOverride / defineExtension
 *   • Whole new view kind        → defineViewType
 *   • Reusable named component   → defineWidget
 *   • Modal flow                 → defineDialog / defineSheet / defineFullscreen / definePopover
 *   • Multi-step flow            → defineWizard
 *   • Invocable behaviour        → defineAction
 *
 * Every defineX returns a small "handle" object with `.open()` (for
 * overlays/wizards) or `.run()` (for actions) so the author can keep a
 * typed reference to what they registered.
 */

import type { ComponentType } from 'react'
import { ComponentRegistry } from './ComponentRegistry'
import {
  ViewTypeRegistry,
  type ViewTypeRegistration,
} from './ViewKit/ViewTypeRegistry'
import {
  OverlayRegistry,
  type OverlayKind,
  type OverlayComponentProps,
} from './overlay/OverlayRegistry'
import { Overlay } from './overlay/OverlayController'
import { WizardRegistry } from '@/components/wizard/WizardRegistry'
import type { WizardDefinition } from '@/components/wizard/types'
import { Action, type ActionDefinition, type ActionContext } from './action/ActionRegistry'

// ── Components (slot / override / extend / widget) ────────────────────

export interface ScopedOptions {
  /** Restrict to a specific model — e.g. `defineSlot('form.actions', X, { model: 'invoices' })`. */
  model?: string
  /** Restrict to a specific persona code. */
  persona?: string
  /** Ordering — higher = earlier in slot, or wins for override. */
  priority?: number
  /** Module attribution for debugging / studio. */
  module?: string
}

function scopedKey(base: string, opts?: ScopedOptions): string {
  let key = base
  if (opts?.model) key += `:${opts.model}`
  if (opts?.persona) key += `:persona:${opts.persona}`
  return key
}

/**
 * Inject a component into a documented slot (form header, list toolbar,
 * kanban card body, etc.). Multiple injections compose by priority.
 */
export function defineSlot(
  slotName: string,
  Component: ComponentType<any>,
  opts?: ScopedOptions,
): void {
  ComponentRegistry.slot(scopedKey(slotName, opts), Component, {
    priority: opts?.priority,
    module: opts?.module,
  })
}

/**
 * Replace a component (default or other override) by key. Scoped keys
 * win over global keys at resolve time.
 */
export function defineOverride(
  key: string,
  Component: ComponentType<any>,
  opts?: ScopedOptions,
): void {
  ComponentRegistry.override(scopedKey(key, opts), Component, {
    priority: opts?.priority,
    module: opts?.module,
  })
}

/**
 * Wrap an existing component without replacing it. The wrapper sees the
 * original as its first arg and returns a new component. Multiple
 * extensions chain by priority (lowest = innermost).
 */
export function defineExtension(
  key: string,
  wrapper: (Original: ComponentType<any>) => ComponentType<any>,
  opts?: ScopedOptions,
): void {
  ComponentRegistry.extend(scopedKey(key, opts), wrapper, {
    priority: opts?.priority,
    module: opts?.module,
  })
}

/**
 * Register a reusable named component (widget). Field renderers, kanban
 * cards, badge components and one-off custom blocks all live here. The
 * registered widget can be referenced from a view definition via
 * `widget: 'my-widget-name'`.
 */
export function defineWidget(name: string, Component: ComponentType<any>): void {
  ComponentRegistry.registerDefault(`widget.${name}`, Component)
}

// ── View types ────────────────────────────────────────────────────────

/** Register an entirely new view type — alias for `registerViewType`
 *  so this SDK is the single import for module authors. */
export function defineViewType(reg: ViewTypeRegistration): void {
  ViewTypeRegistry.register(reg)
}

// ── Overlays (dialog / sheet / popover / fullscreen) ──────────────────

export interface OverlayHandle<P = any, R = any> {
  /** The registered id. */
  id: string
  /** Programmatically open the overlay. Resolves with whatever the
   *  component passes to `close(result)`, rejects on cancel. */
  open: (props?: P) => Promise<R>
}

interface DefineOverlayOptions {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  dismissible?: boolean
  module?: string
}

function defineOverlayInternal<P, R>(
  id: string,
  kind: OverlayKind,
  Component: ComponentType<OverlayComponentProps & P>,
  opts: DefineOverlayOptions & { side?: 'left' | 'right' | 'top' | 'bottom' } = {},
): OverlayHandle<P, R> {
  OverlayRegistry.register({
    id,
    kind,
    component: Component as ComponentType<OverlayComponentProps>,
    size: opts.size,
    side: opts.side,
    dismissible: opts.dismissible,
    module: opts.module,
  })
  return {
    id,
    open: (props?: P) => Overlay.open<R>(id, (props || {}) as Record<string, any>),
  }
}

/** Centered modal dialog. */
export function defineDialog<P = Record<string, any>, R = any>(
  id: string,
  Component: ComponentType<OverlayComponentProps & P>,
  opts?: DefineOverlayOptions,
): OverlayHandle<P, R> {
  return defineOverlayInternal<P, R>(id, 'dialog', Component, opts)
}

/** Side drawer (default right). */
export function defineSheet<P = Record<string, any>, R = any>(
  id: string,
  Component: ComponentType<OverlayComponentProps & P>,
  opts?: DefineOverlayOptions & { side?: 'left' | 'right' | 'top' | 'bottom' },
): OverlayHandle<P, R> {
  return defineOverlayInternal<P, R>(id, 'sheet', Component, opts)
}

/** Floating panel — non-anchored, centered on viewport. */
export function definePopover<P = Record<string, any>, R = any>(
  id: string,
  Component: ComponentType<OverlayComponentProps & P>,
  opts?: DefineOverlayOptions,
): OverlayHandle<P, R> {
  return defineOverlayInternal<P, R>(id, 'popover', Component, opts)
}

/** Edge-to-edge surface — component renders its own chrome. */
export function defineFullscreen<P = Record<string, any>, R = any>(
  id: string,
  Component: ComponentType<OverlayComponentProps & P>,
  opts?: DefineOverlayOptions,
): OverlayHandle<P, R> {
  return defineOverlayInternal<P, R>(id, 'fullscreen', Component, opts)
}

// ── Wizards ───────────────────────────────────────────────────────────

export interface WizardHandle<TData = any, R = any> {
  id: string
  /** Open the wizard with optional seed data. */
  open: (initialData?: Partial<TData>) => Promise<R>
}

/**
 * Multi-step wizard. The runtime renders steps from `definition.steps`
 * and resolves `Overlay.open(id)` with the value `onComplete` returns.
 */
export function defineWizard<TData = Record<string, any>, R = any>(
  definition: WizardDefinition<TData>,
): WizardHandle<TData, R> {
  WizardRegistry.register(definition as WizardDefinition)
  return {
    id: definition.id,
    open: (initialData?: Partial<TData>) =>
      Overlay.open<R>(definition.id, (initialData || {}) as Record<string, any>),
  }
}

// ── Actions ───────────────────────────────────────────────────────────

export interface ActionHandle<R = any> {
  id: string
  run: (ctx?: ActionContext) => Promise<R>
}

/**
 * Register an invocable action. Becomes available to:
 *   - the action toolbar (when `models` is set)
 *   - the command palette (always)
 *   - keyboard shortcuts (when `shortcut` is set)
 *   - direct callers via `Action.run('<id>', ctx)`
 */
export function defineAction<R = any>(def: ActionDefinition): ActionHandle<R> {
  Action.register(def)
  return {
    id: def.id,
    run: (ctx?: ActionContext) => Action.run<R>(def.id, ctx),
  }
}

// ── Re-exports — single import surface for module authors ─────────────

export { Overlay } from './overlay/OverlayController'
export { Action } from './action/ActionRegistry'
export { ComponentRegistry } from './ComponentRegistry'
export { ViewTypeRegistry } from './ViewKit/ViewTypeRegistry'
export type { OverlayComponentProps } from './overlay/OverlayRegistry'
export type { WizardDefinition, WizardStep, WizardStepProps } from '@/components/wizard/types'
export type { ActionContext, ActionDefinition } from './action/ActionRegistry'
export type { ViewTypeRegistration } from './ViewKit/ViewTypeRegistry'
