/**
 * ViewMerger — Applies extension operations to a parent view definition.
 *
 * This is the core engine for view inheritance. It takes a parent view's
 * `definition` (JSONB) and an array of extension records, then produces
 * a merged definition with all operations applied in sequence order.
 */
import type {
  ViewOperation,
  ViewExtension,
  AddFieldOp,
  ModifyFieldOp,
  RemoveFieldOp,
  AddTabOp,
  AddGroupOp,
  AddToGroupOp,
  AddFilterOp,
  RemoveFilterOp,
  AddSmartButtonOp,
  SetAttributeOp,
} from './types'

export class ViewMerger {
  /**
   * Merge parent definition with all extension operations.
   * Extensions are sorted by sequence and applied in order.
   */
  static merge(parent: Record<string, any>, extensions: ViewExtension[]): Record<string, any> {
    const result = structuredClone(parent)
    const sorted = [...extensions].sort((a, b) => (a.sequence || 10) - (b.sequence || 10))

    for (const ext of sorted) {
      if (!ext.operations || !Array.isArray(ext.operations)) continue
      for (const op of ext.operations) {
        this.applyOperation(result, op)
      }
    }

    return result
  }

  private static applyOperation(def: Record<string, any>, op: ViewOperation): void {
    switch (op.op) {
      case 'add_field':     return this.addField(def, op)
      case 'modify_field':  return this.modifyField(def, op)
      case 'remove_field':  return this.removeField(def, op)
      case 'add_tab':       return this.addTab(def, op)
      case 'add_group':     return this.addGroup(def, op)
      case 'add_to_group':  return this.addToGroup(def, op)
      case 'add_filter':    return this.addFilter(def, op)
      case 'remove_filter': return this.removeFilter(def, op)
      case 'add_smart_button': return this.addSmartButton(def, op)
      case 'set_attribute': return this.setAttribute(def, op)
    }
  }

  // ===== Field Operations =====

  private static addField(def: Record<string, any>, op: AddFieldOp): void {
    if (!def.fields) def.fields = {}
    def.fields[op.field] = op.definition

    // Optionally insert into layout
    if (op.target && def.layout) {
      const { tab, group, position = 'after', anchor } = op.target
      if (tab) {
        this.insertFieldInLayout(def.layout, op.field, tab, group, position, anchor)
      }
    }
  }

  private static modifyField(def: Record<string, any>, op: ModifyFieldOp): void {
    if (!def.fields?.[op.field]) return
    Object.assign(def.fields[op.field], op.values)
  }

  private static removeField(def: Record<string, any>, op: RemoveFieldOp): void {
    if (def.fields) {
      delete def.fields[op.field]
    }
    // Remove from all layout groups
    if (def.layout) {
      this.removeFieldFromLayout(def.layout, op.field)
    }
  }

  // ===== Layout Operations =====

  private static addTab(def: Record<string, any>, op: AddTabOp): void {
    if (!def.layout) def.layout = {}
    if (!def.layout.tabs) def.layout.tabs = []

    const idx = op.anchor
      ? def.layout.tabs.findIndex((t: any) => t.name === op.anchor)
      : -1

    if (idx === -1) {
      def.layout.tabs.push(op.tab)
    } else {
      const insertAt = (op.position === 'before') ? idx : idx + 1
      def.layout.tabs.splice(insertAt, op.position === 'replace' ? 1 : 0, op.tab)
    }
  }

  private static addGroup(def: Record<string, any>, op: AddGroupOp): void {
    const tab = def.layout?.tabs?.find((t: any) => t.name === op.tab)
    if (!tab) return
    if (!tab.groups) tab.groups = []

    const idx = op.anchor
      ? tab.groups.findIndex((g: any) => g.string === op.anchor)
      : -1

    if (idx === -1) {
      tab.groups.push(op.group)
    } else {
      const insertAt = (op.position === 'before') ? idx : idx + 1
      tab.groups.splice(insertAt, op.position === 'replace' ? 1 : 0, op.group)
    }
  }

  private static addToGroup(def: Record<string, any>, op: AddToGroupOp): void {
    const tab = def.layout?.tabs?.find((t: any) => t.name === op.tab)
    if (!tab?.groups) return

    const group = tab.groups.find((g: any) => g.string === op.group)
    if (!group?.fields) return

    for (const field of op.fields) {
      if (group.fields.includes(field)) continue

      if (op.anchor) {
        const anchorIdx = group.fields.indexOf(op.anchor)
        if (anchorIdx !== -1) {
          const insertAt = (op.position === 'before') ? anchorIdx : anchorIdx + 1
          group.fields.splice(insertAt, 0, field)
          continue
        }
      }
      group.fields.push(field)
    }
  }

  // ===== Filter Operations =====

  private static addFilter(def: Record<string, any>, op: AddFilterOp): void {
    if (!def.filters) def.filters = []
    // Replace if same id exists
    const idx = def.filters.findIndex((f: any) => f.id === op.filter.id)
    if (idx !== -1) {
      def.filters[idx] = op.filter
    } else {
      def.filters.push(op.filter)
    }
  }

  private static removeFilter(def: Record<string, any>, op: RemoveFilterOp): void {
    if (!def.filters) return
    def.filters = def.filters.filter((f: any) => f.id !== op.filterId)
  }

  // ===== Smart Button Operations =====

  private static addSmartButton(def: Record<string, any>, op: AddSmartButtonOp): void {
    if (!def.smartButtons) def.smartButtons = []
    def.smartButtons.push(op.button)
  }

  // ===== Attribute Operations =====

  private static setAttribute(def: Record<string, any>, op: SetAttributeOp): void {
    def[op.key] = op.value
  }

  // ===== Layout Helpers =====

  private static insertFieldInLayout(
    layout: Record<string, any>,
    field: string,
    tabName: string,
    groupTitle: string | undefined,
    position: string,
    anchor: string | undefined
  ): void {
    const tab = layout.tabs?.find((t: any) => t.name === tabName)
    if (!tab?.groups || tab.groups.length === 0) return

    // Find target group
    const group = groupTitle
      ? tab.groups.find((g: any) => g.string === groupTitle)
      : tab.groups[0]
    if (!group) return
    if (!group.fields) group.fields = []

    if (anchor) {
      const anchorIdx = group.fields.indexOf(anchor)
      if (anchorIdx !== -1) {
        const insertAt = (position === 'before') ? anchorIdx : anchorIdx + 1
        group.fields.splice(insertAt, 0, field)
        return
      }
    }
    group.fields.push(field)
  }

  private static removeFieldFromLayout(layout: Record<string, any>, field: string): void {
    const sections = ['header', 'tabs', 'footer'] as const
    for (const section of sections) {
      if (!layout[section]) continue
      if (section === 'tabs') {
        for (const tab of layout.tabs) {
          if (!tab.groups) continue
          for (const group of tab.groups) {
            if (group.fields) {
              group.fields = group.fields.filter((f: string) => f !== field)
            }
          }
        }
      } else {
        for (const group of layout[section]) {
          if (group.fields) {
            group.fields = group.fields.filter((f: string) => f !== field)
          }
        }
      }
    }
  }
}
