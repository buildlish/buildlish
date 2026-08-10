/**
 * Customization Pack — operation types.
 *
 * A "pack" is one CustomizationManifest row whose `operations` array
 * contains the full set of deltas. Ops are categorised by `target`
 * (component | model | view | menu | label) so the applier can fan
 * them out to the right registry without a giant switch on `op`.
 *
 * Every op MUST be JSON-serialisable so the entire pack round-trips
 * through `pack.json` files (Git source of truth) and the DB
 * (runtime cache + Studio editing surface).
 *
 * Schema versioning: the parent manifest carries `schemaVersion`.
 * Bump it whenever an op gets a non-additive change so the
 * importer can run migrations before applying.
 */

// ── Component-layer ops (existing — UI component swap/style) ─────
export type ComponentOp =
  | { target: 'component'; op: 'replace';        registryKey: string; component: string }
  | { target: 'component'; op: 'extend';         registryKey: string; component: string; before?: boolean }
  | { target: 'component'; op: 'classOverride';  registryKey: string; classes: string }
  | { target: 'component'; op: 'slot';           registryKey: string; slotKey: string; component: string }
  | { target: 'component'; op: 'propsOverride';  registryKey: string; props: Record<string, any> }
  | { target: 'component'; op: 'hide';           registryKey: string }
  | { target: 'component'; op: 'styleVar';       registryKey: string; vars: Record<string, string> }

// ── Model-layer ops (schema-adjacent customization) ──────────────
// "field_add" registers an additional field on a model via the
// existing ModelExtension primitive (`ModelRegistry.extend`). The
// DDL for the underlying column is NOT auto-applied — packs declare
// schema, an explicit `customization.migrate` runs DDL. This keeps
// boot side-effect-free per the install/upgrade discipline.
export type ModelOp =
  | { target: 'model'; op: 'field_add';     model: string; field: string; definition: Record<string, any> }
  | { target: 'model'; op: 'field_modify';  model: string; field: string; changes: Record<string, any> }
  | { target: 'model'; op: 'field_remove';  model: string; field: string }
  | { target: 'model'; op: 'hook_add';      model: string; event: 'beforeCreate' | 'afterCreate' | 'beforeUpdate' | 'afterUpdate' | 'beforeDelete' | 'afterDelete'; handlerCode: string }

// ── View-layer ops ───────────────────────────────────────────────
// view.extend appends a new view row with mode='extension' and
// inherit_id pointing at the target view — the existing ViewMerger
// in core then composes them at cache-warm time.
export type ViewOp =
  | { target: 'view'; op: 'extend';      view: string; patch: ViewPatch }
  | { target: 'view'; op: 'replace';     view: string; definition: Record<string, any> }
  | { target: 'view'; op: 'hide_field';  view: string; field: string }
  | { target: 'view'; op: 'add_filter';  view: string; filter: { id: string; name: string; domain: any[]; default?: boolean } }

export interface ViewPatch {
  fields?:   Record<string, any>          // shallow-merge into definition.fields
  filters?:  Array<Record<string, any>>   // appended
  columns?:  string[]                     // override column order
  orderBy?:  string[]
  limit?:    number
}

// ── Menu-layer ops ───────────────────────────────────────────────
export type MenuOp =
  | { target: 'menu'; op: 'add';      parent?: string; menu: Record<string, any> }
  | { target: 'menu'; op: 'hide';     code: string }
  | { target: 'menu'; op: 'relabel';  code: string; name: string }
  | { target: 'menu'; op: 'reorder';  code: string; sequence: number }

// ── Label / i18n overrides ───────────────────────────────────────
// Cheapest and most-requested customization ("call Customer → Client
// everywhere"). Stored as a registry consulted by the view enricher
// and label resolver — no view rows duplicated.
export type LabelOp =
  | { target: 'label'; op: 'override';  key: string; value: string; locale?: string }

export type CustomizationOp = ComponentOp | ModelOp | ViewOp | MenuOp | LabelOp

// ── Pack file format (the JSON/YAML that lives in Git) ──────────
export interface CustomizationPackFile {
  /** Stable identifier; matches CustomizationManifest.code on import */
  code: string
  /** Human-facing name for the Studio UI */
  name: string
  /** Free-form summary of what the pack does */
  description?: string
  /** Semver — bumped when operations change */
  version: string
  /** Schema version for the operations format itself */
  schemaVersion: number
  /** Resolution priority — higher overrides lower */
  priority?: number
  /** Optional scope hints; usually set per-install via the API */
  scope?: {
    tenantId?: string
    companyId?: string
    moduleCode?: string
    roleId?: string
    userId?: string
  }
  tags?: string[]
  operations: CustomizationOp[]
}

/** Result of applying a single op — surfaced for telemetry + drift logs. */
export interface OpApplyResult {
  op: CustomizationOp
  ok: boolean
  detail?: string
  error?: string
}
