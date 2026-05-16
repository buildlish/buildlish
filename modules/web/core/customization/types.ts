/**
 * Customization manifest — the portable JSON format that describes how
 * a tenant / company / user has customized the UI. Every customization in
 * Buildlish is expressed as a manifest entry — there is no hardcoded UI.
 *
 * Manifests are:
 *   • Stored in DB (per tenant / per user / per module / per role)
 *   • Loaded on app boot and applied to ComponentRegistry
 *   • Exportable as JSON (share workflows + UI between companies)
 *   • Editable live in the CustomizationPanel
 *
 * Resolution order at runtime (highest → lowest priority):
 *   1. User-level customization      (priority 1000)
 *   2. Role-level customization      (priority  500)
 *   3. Company-level customization   (priority  300)
 *   4. Tenant-level customization    (priority  100)
 *   5. Module-level customization    (priority   50)
 *   6. Built-in default              (priority    0)
 */

import type { ComponentType } from 'react'
import type React from 'react'

// ─── Operation types ─────────────────────────────────────────

/**
 * Replace — swap a component for a different one (from VariantLibrary
 * or a custom React component registered by a module).
 */
export interface ReplaceOp {
  op: 'replace'
  /** Component key to replace (e.g., 'view.list', 'field.string') */
  key: string
  /** Optional model scope (e.g., 'crm_leads' to only affect that model) */
  scope?: string
  /** Variant ID from VariantLibrary, or 'custom' to use customComponent */
  variant: string
  /** Custom React component identifier (registered separately) */
  customComponent?: string
  /** Props to pass to the replacement component */
  props?: Record<string, any>
}

/**
 * Extend — wrap the existing component with a HOC. The HOC chain is
 * defined declaratively: add a header, add a footer, wrap in a tooltip,
 * inject a banner, etc.
 */
export interface ExtendOp {
  op: 'extend'
  key: string
  scope?: string
  /** Wrapper recipe from a known wrapper library */
  wrapper: WrapperRecipe
  priority?: number
}

/**
 * ClassOverride — change Tailwind class names on the rendered DOM.
 * Targets any element by data-component-key or data-studio-id selector.
 * The actual replacement happens via a runtime <style> tag and a small
 * MutationObserver that re-applies on hot reload.
 */
export interface ClassOverrideOp {
  op: 'classOverride'
  key: string
  scope?: string
  /** Sub-selector inside the component (e.g., '.btn-primary', 'button[type=submit]') */
  selector?: string
  /** Mode: 'add' (append), 'remove' (strip), 'replace' (set exactly) */
  mode: 'add' | 'remove' | 'replace'
  /** Space-separated class names */
  classes: string
}

/**
 * Slot — inject a component into a named slot (e.g., add a button to
 * the form header, add a banner to the sidebar top).
 */
export interface SlotOp {
  op: 'slot'
  /** Slot name (e.g., 'slot.form.actions') */
  slotName: string
  scope?: string
  /** Variant ID from VariantLibrary */
  variant: string
  /** Custom React component identifier */
  customComponent?: string
  /** Props to pass to the injected component */
  props?: Record<string, any>
  priority?: number
}

/**
 * PropsOverride — patch the default props of a component for a scope.
 * Useful when you don't want to replace the component, just change its
 * default behavior (e.g., always set `dense={true}` for a model).
 */
export interface PropsOverrideOp {
  op: 'propsOverride'
  key: string
  scope?: string
  /** Props to merge into the component's incoming props */
  props: Record<string, any>
}

/**
 * Hide — completely hide a component for a scope.
 */
export interface HideOp {
  op: 'hide'
  key: string
  scope?: string
}

/**
 * StyleVar — override CSS variables for a scope. Useful for "this
 * model has its own brand colors" (e.g., HR uses green primary).
 */
export interface StyleVarOp {
  op: 'styleVar'
  scope?: string
  /** Map of CSS variable name → value (without -- prefix) */
  vars: Record<string, string>
}

export type CustomizationOp =
  | ReplaceOp
  | ExtendOp
  | ClassOverrideOp
  | SlotOp
  | PropsOverrideOp
  | HideOp
  | StyleVarOp

// ─── Wrapper recipes ─────────────────────────────────────────

/**
 * Declarative wrapper recipes — used by ExtendOp. Each recipe is a known
 * pattern (banner, tooltip, badge, padding, conditional render, etc.)
 * that the runtime knows how to build into a HOC.
 *
 * New recipes can be registered via `registerWrapperRecipe()`.
 */
export type WrapperRecipe =
  | { type: 'banner'; message: string; variant?: 'info' | 'success' | 'warning' | 'destructive'; position?: 'top' | 'bottom' }
  | { type: 'tooltip'; text: string; side?: 'top' | 'right' | 'bottom' | 'left' }
  | { type: 'badge'; label: string; variant?: 'default' | 'secondary' | 'outline' | 'destructive' }
  | { type: 'padding'; value: string }
  | { type: 'card'; title?: string; description?: string }
  | { type: 'conditional'; when: string /* JS expression evaluated against context */ }
  | { type: 'wrapElement'; tag: keyof React.JSX.IntrinsicElements; className?: string }
  | { type: 'custom'; wrapperId: string; props?: Record<string, any> }

// ─── Manifest ────────────────────────────────────────────────

export interface CustomizationManifest {
  /** Stable ID — used for diffing on save */
  id: string
  /** Human label shown in the UI */
  name: string
  /** Manifest version (for migrations) */
  version: number
  /** Scope this manifest applies to */
  appliesTo: {
    tenantId?: string
    companyId?: string
    userId?: string
    roleId?: string
    moduleCode?: string
  }
  /** When this manifest was created/updated */
  createdAt?: string
  updatedAt?: string
  /** Priority — higher overrides lower (see types comment above) */
  priority: number
  /** Whether this manifest is active */
  active: boolean
  /** Ordered list of operations */
  operations: CustomizationOp[]
  /** Optional notes/description (markdown) */
  description?: string
}

// ─── Variant library ─────────────────────────────────────────

/**
 * A pre-built component variant that users can swap in via the UI.
 * Variants are grouped by component key — e.g., 'view.list' has
 * variants like 'default', 'compact', 'spacious', 'card-grid'.
 */
export interface ComponentVariant {
  /** Unique variant ID (e.g., 'view.list.compact') */
  id: string
  /** Component key this variant fits (e.g., 'view.list') */
  componentKey: string
  /** Display name shown in the picker */
  name: string
  /** One-line description */
  description: string
  /** Tags for filtering (e.g., ['compact', 'mobile-friendly']) */
  tags: string[]
  /** The React component */
  component: ComponentType<any>
  /** Optional preview thumbnail URL or data URI */
  preview?: string
  /** Default props for this variant */
  defaultProps?: Record<string, any>
  /** Module that registered this variant (for attribution) */
  module?: string
}

// ─── Stored types (from API) ─────────────────────────────────

export interface CustomizationSyncPayload {
  manifests: CustomizationManifest[]
}
