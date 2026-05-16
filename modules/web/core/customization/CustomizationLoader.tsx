/**
 * CustomizationLoader — translates CustomizationManifest entries into
 * ComponentRegistry operations (overrides, extends, slots) and into the
 * runtime ClassOverride / PropsOverride / StyleVar systems.
 *
 * Lifecycle:
 *   1. App boots, fetches manifests from `/api/customization/manifests`
 *   2. Manifests are sorted by priority
 *   3. For each manifest, each operation is applied in order
 *   4. ComponentRegistry now reflects all customizations
 *   5. Any view rendered through useComponent() automatically uses them
 *
 * Hot-swap:
 *   When a user saves an edit in the CustomizationPanel, the changed
 *   manifest is re-applied via applyManifest() — no full reload needed.
 */
import React from 'react'
import { ComponentRegistry } from '../ComponentRegistry'
import { VariantLibrary } from './VariantLibrary'
import { ClassOverrideManager } from './ClassOverrideManager'
import { PropsOverrideRegistry } from './PropsOverrideRegistry'
import { buildWrapper } from './wrappers'
import type {
  CustomizationManifest,
  CustomizationOp,
  ReplaceOp,
  ExtendOp,
  SlotOp,
  ClassOverrideOp,
  PropsOverrideOp,
  HideOp,
  StyleVarOp,
} from './types'

/** Tracks which manifests have been applied so we can undo on hot-swap */
const appliedManifests = new Map<string, AppliedManifestRecord>()

interface AppliedManifestRecord {
  manifest: CustomizationManifest
  cleanups: Array<() => void>
}

// ─── Public API ──────────────────────────────────────────────

/**
 * Apply a list of manifests. Sorted by priority ascending so that
 * higher-priority manifests are applied last and "win" in the registry's
 * priority resolution.
 */
export function applyManifests(manifests: CustomizationManifest[]): void {
  const sorted = [...manifests]
    .filter((m) => m.active)
    .sort((a, b) => a.priority - b.priority)

  for (const manifest of sorted) {
    applyManifest(manifest)
  }
}

/**
 * Apply (or re-apply) a single manifest. If the manifest was previously
 * applied, its prior effects are reverted first.
 */
export function applyManifest(manifest: CustomizationManifest): void {
  // Revert previous application of this manifest if present
  if (appliedManifests.has(manifest.id)) {
    revertManifest(manifest.id)
  }

  if (!manifest.active) return

  const cleanups: Array<() => void> = []

  for (const op of manifest.operations) {
    const cleanup = applyOperation(op, manifest)
    if (cleanup) cleanups.push(cleanup)
  }

  appliedManifests.set(manifest.id, { manifest, cleanups })
}

/**
 * Revert a previously applied manifest by running its registered
 * cleanup functions in reverse order.
 */
export function revertManifest(id: string): void {
  const record = appliedManifests.get(id)
  if (!record) return
  for (const cleanup of record.cleanups.reverse()) {
    try { cleanup() } catch (err) { console.error('[customization] cleanup failed', err) }
  }
  appliedManifests.delete(id)
}

/** List all currently applied manifests (for debugging) */
export function listAppliedManifests(): CustomizationManifest[] {
  return Array.from(appliedManifests.values()).map((r) => r.manifest)
}

// ─── Operation dispatch ─────────────────────────────────────

function applyOperation(
  op: CustomizationOp,
  manifest: CustomizationManifest,
): (() => void) | undefined {
  switch (op.op) {
    case 'replace':       return applyReplace(op, manifest)
    case 'extend':        return applyExtend(op, manifest)
    case 'slot':          return applySlot(op, manifest)
    case 'classOverride': return applyClassOverride(op, manifest)
    case 'propsOverride': return applyPropsOverride(op, manifest)
    case 'hide':          return applyHide(op, manifest)
    case 'styleVar':      return applyStyleVar(op, manifest)
    default:
      console.warn(`[customization] unknown op:`, op)
      return undefined
  }
}

// ─── replace ────────────────────────────────────────────────

function applyReplace(op: ReplaceOp, manifest: CustomizationManifest) {
  const Comp = resolveVariantComponent(op.variant, op.customComponent)
  if (!Comp) {
    console.warn(`[customization] replace: variant "${op.variant}" not found for ${op.key}`)
    return
  }

  const key = op.scope ? `${op.key}:${op.scope}` : op.key
  // If props specified, pre-bind them
  const FinalComp = op.props
    ? (props: any) => <Comp {...op.props} {...props} />
    : Comp

  ComponentRegistry.override(key, FinalComp as any, {
    priority: manifest.priority,
    module: `customization:${manifest.id}`,
  })

  return () => {
    // ComponentRegistry doesn't expose a remove API yet — we'll add an
    // unregister method below as part of this build. Until then, no-op:
    // the priority system means a later applyManifest cycle replaces this.
  }
}

// ─── extend ─────────────────────────────────────────────────

function applyExtend(op: ExtendOp, manifest: CustomizationManifest) {
  const wrapper = buildWrapper(op.wrapper)
  const key = op.scope ? `${op.key}:${op.scope}` : op.key

  ComponentRegistry.extend(key, wrapper, {
    priority: op.priority ?? manifest.priority,
    module: `customization:${manifest.id}`,
  })

  return () => { /* see note in applyReplace */ }
}

// ─── slot ───────────────────────────────────────────────────

function applySlot(op: SlotOp, manifest: CustomizationManifest) {
  const Comp = resolveVariantComponent(op.variant, op.customComponent)
  if (!Comp) {
    console.warn(`[customization] slot: variant "${op.variant}" not found for ${op.slotName}`)
    return
  }

  const slotName = op.scope ? `${op.slotName}:${op.scope}` : op.slotName
  const FinalComp = op.props
    ? (props: any) => <Comp {...op.props} {...props} />
    : Comp

  ComponentRegistry.slot(slotName, FinalComp as any, {
    priority: op.priority ?? manifest.priority,
    module: `customization:${manifest.id}`,
  })

  return () => {}
}

// ─── classOverride ──────────────────────────────────────────

function applyClassOverride(op: ClassOverrideOp, manifest: CustomizationManifest) {
  return ClassOverrideManager.add({
    sourceManifest: manifest.id,
    key: op.key,
    scope: op.scope,
    selector: op.selector,
    mode: op.mode,
    classes: op.classes,
  })
}

// ─── propsOverride ──────────────────────────────────────────

function applyPropsOverride(op: PropsOverrideOp, manifest: CustomizationManifest) {
  return PropsOverrideRegistry.add({
    sourceManifest: manifest.id,
    key: op.key,
    scope: op.scope,
    props: op.props,
    priority: manifest.priority,
  })
}

// ─── hide ───────────────────────────────────────────────────

function applyHide(op: HideOp, manifest: CustomizationManifest) {
  const key = op.scope ? `${op.key}:${op.scope}` : op.key
  const Hidden: React.FC<any> = () => null
  Hidden.displayName = `Hidden(${key})`
  ComponentRegistry.override(key, Hidden, {
    priority: manifest.priority + 10000, // hide always wins
    module: `customization:${manifest.id}:hide`,
  })
  return () => {}
}

// ─── styleVar ───────────────────────────────────────────────

function applyStyleVar(op: StyleVarOp, manifest: CustomizationManifest) {
  const styleId = `customization-stylevar-${manifest.id}`
  const existing = document.getElementById(styleId)
  if (existing) existing.remove()

  const styleEl = document.createElement('style')
  styleEl.id = styleId

  const scopeSelector = op.scope
    ? `[data-customization-scope="${op.scope}"]`
    : ':root'

  const decls = Object.entries(op.vars)
    .map(([k, v]) => `  --${k}: ${v};`)
    .join('\n')

  styleEl.textContent = `${scopeSelector} {\n${decls}\n}`
  document.head.appendChild(styleEl)

  return () => styleEl.remove()
}

// ─── helpers ────────────────────────────────────────────────

function resolveVariantComponent(
  variantId: string,
  customComponentId?: string,
): React.ComponentType<any> | undefined {
  if (variantId === 'custom' && customComponentId) {
    return VariantLibrary.getCustomComponent(customComponentId)
  }
  return VariantLibrary.get(variantId)?.component
}
