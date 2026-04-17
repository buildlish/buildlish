/**
 * View Inheritance & Extension — Operation Types.
 *
 * Modules extend other modules' views by declaring an array of ViewOperation objects.
 * These are applied in sequence order by ViewMerger to produce the final merged view.
 *
 * Unlike Odoo's XPath targeting, operations reference elements by name (tab name,
 * group title, field name) — more resilient to parent view changes.
 */

// ===== Positioning =====

export type InsertPosition = 'before' | 'after' | 'replace'

export interface FieldTarget {
  /** Tab name (for form layout). If omitted, field is only added to `fields` dict. */
  tab?: string
  /** Group title within the tab. If omitted, field is appended to first group. */
  group?: string
  /** Position relative to anchor. Default: 'after'. */
  position?: InsertPosition
  /** Existing field name to position relative to. If omitted, appends to end. */
  anchor?: string
}

// ===== Field Operations =====

export interface AddFieldOp {
  op: 'add_field'
  field: string
  definition: Record<string, any>
  target?: FieldTarget
}

export interface ModifyFieldOp {
  op: 'modify_field'
  field: string
  values: Record<string, any>
}

export interface RemoveFieldOp {
  op: 'remove_field'
  field: string
}

// ===== Layout Operations =====

export interface AddTabOp {
  op: 'add_tab'
  tab: { name: string; groups: Array<{ string?: string; columns?: number; fields: string[] }> }
  position?: InsertPosition
  anchor?: string
}

export interface AddGroupOp {
  op: 'add_group'
  tab: string
  group: { string?: string; columns?: number; fields: string[] }
  position?: InsertPosition
  anchor?: string
}

export interface AddToGroupOp {
  op: 'add_to_group'
  tab: string
  group: string
  fields: string[]
  position?: InsertPosition
  anchor?: string
}

// ===== Filter Operations =====

export interface AddFilterOp {
  op: 'add_filter'
  filter: { id: string; name: string; domain: any; default?: boolean; [key: string]: any }
}

export interface RemoveFilterOp {
  op: 'remove_filter'
  filterId: string
}

// ===== Smart Button Operations =====

export interface AddSmartButtonOp {
  op: 'add_smart_button'
  button: { label: string; icon?: string; model: string; domain: any; viewType?: string; color?: string }
}

// ===== Attribute Operations =====

export interface SetAttributeOp {
  op: 'set_attribute'
  key: string
  value: any
}

// ===== Union Type =====

export type ViewOperation =
  | AddFieldOp
  | ModifyFieldOp
  | RemoveFieldOp
  | AddTabOp
  | AddGroupOp
  | AddToGroupOp
  | AddFilterOp
  | RemoveFilterOp
  | AddSmartButtonOp
  | SetAttributeOp

// ===== Extension Record =====

export interface ViewExtension {
  id: string
  inherit_id: string
  module: string
  sequence: number
  operations: ViewOperation[]
  is_active?: boolean
}
