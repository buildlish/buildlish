/**
 * ViewMerger tests — validates the view inheritance/extension engine.
 * Pure logic tests, no database required.
 */
import { describe, it, expect } from 'vitest'
import { ViewMerger } from '../../packages/core/src/view/ViewMerger'

// ─── Base parent view used across tests ─────────────────────

const parentView = () => ({
  type: 'form',
  model: 'CrmLead',
  fields: {
    name: { type: 'string', required: true },
    status: { type: 'enum', enum: ['new', 'qualified', 'won', 'lost'] },
    email: { type: 'email' },
  },
  layout: {
    tabs: [
      {
        name: 'general',
        string: 'General',
        groups: [
          { string: 'info', fields: ['name', 'email'] },
          { string: 'status', fields: ['status'] },
        ],
      },
    ],
  },
  filters: [
    { id: 'active', label: 'Active', domain: [['status', '!=', 'lost']] },
  ],
})

// ─── No-op cases ────────────────────────────────────────────

describe('ViewMerger — no-op', () => {
  it('returns clone of parent when no extensions', () => {
    const parent = parentView()
    const merged = ViewMerger.merge(parent, [])
    expect(merged).toEqual(parent)
    // Must be a deep clone, not same reference
    expect(merged).not.toBe(parent)
  })

  it('ignores extensions with no operations', () => {
    const parent = parentView()
    const merged = ViewMerger.merge(parent, [
      { id: 'ext1', viewId: 'v1', module: 'test', sequence: 10, operations: undefined as any },
    ])
    expect(merged).toEqual(parent)
  })
})

// ─── add_field ──────────────────────────────────────────────

describe('ViewMerger — add_field', () => {
  it('adds a new field to definition', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'crm_ext', sequence: 10,
        operations: [
          { op: 'add_field', field: 'phone', definition: { type: 'phone' } },
        ],
      },
    ])
    expect(merged.fields.phone).toEqual({ type: 'phone' })
  })

  it('adds field to layout with target', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'crm_ext', sequence: 10,
        operations: [
          {
            op: 'add_field',
            field: 'phone',
            definition: { type: 'phone' },
            target: { tab: 'general', group: 'info', position: 'after', anchor: 'email' },
          },
        ],
      },
    ])
    const infoGroup = merged.layout.tabs[0].groups[0]
    expect(infoGroup.fields).toContain('phone')
    expect(infoGroup.fields.indexOf('phone')).toBe(infoGroup.fields.indexOf('email') + 1)
  })
})

// ─── modify_field ───────────────────────────────────────────

describe('ViewMerger — modify_field', () => {
  it('modifies an existing field', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          { op: 'modify_field', field: 'name', values: { required: false, readonly: true } },
        ],
      },
    ])
    expect(merged.fields.name.required).toBe(false)
    expect(merged.fields.name.readonly).toBe(true)
    expect(merged.fields.name.type).toBe('string') // unchanged
  })

  it('ignores modify on non-existent field', () => {
    const parent = parentView()
    const merged = ViewMerger.merge(parent, [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          { op: 'modify_field', field: 'nonexistent', values: { required: true } },
        ],
      },
    ])
    expect(merged.fields.nonexistent).toBeUndefined()
  })
})

// ─── remove_field ───────────────────────────────────────────

describe('ViewMerger — remove_field', () => {
  it('removes a field from definition and layout', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          { op: 'remove_field', field: 'email' },
        ],
      },
    ])
    expect(merged.fields.email).toBeUndefined()
    const infoGroup = merged.layout.tabs[0].groups[0]
    expect(infoGroup.fields).not.toContain('email')
  })
})

// ─── add_tab ────────────────────────────────────────────────

describe('ViewMerger — add_tab', () => {
  it('appends a new tab', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          {
            op: 'add_tab',
            tab: { name: 'notes', string: 'Notes', groups: [] },
          },
        ],
      },
    ])
    expect(merged.layout.tabs).toHaveLength(2)
    expect(merged.layout.tabs[1].name).toBe('notes')
  })

  it('inserts tab before an anchor', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          {
            op: 'add_tab',
            tab: { name: 'priority', string: 'Priority', groups: [] },
            anchor: 'general',
            position: 'before',
          },
        ],
      },
    ])
    expect(merged.layout.tabs[0].name).toBe('priority')
    expect(merged.layout.tabs[1].name).toBe('general')
  })
})

// ─── add_filter / remove_filter ─────────────────────────────

describe('ViewMerger — filters', () => {
  it('adds a new filter', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          { op: 'add_filter', filter: { id: 'won', label: 'Won', domain: [['status', '=', 'won']] } },
        ],
      },
    ])
    expect(merged.filters).toHaveLength(2)
    expect(merged.filters[1].id).toBe('won')
  })

  it('replaces existing filter with same id', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          { op: 'add_filter', filter: { id: 'active', label: 'Active (updated)', domain: [['status', '=', 'new']] } },
        ],
      },
    ])
    expect(merged.filters).toHaveLength(1)
    expect(merged.filters[0].label).toBe('Active (updated)')
  })

  it('removes a filter by id', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          { op: 'remove_filter', filterId: 'active' },
        ],
      },
    ])
    expect(merged.filters).toHaveLength(0)
  })
})

// ─── add_smart_button ───────────────────────────────────────

describe('ViewMerger — smart buttons', () => {
  it('adds a smart button', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          { op: 'add_smart_button', button: { label: 'Invoices', icon: 'receipt', action: 'view_invoices' } },
        ],
      },
    ])
    expect(merged.smartButtons).toHaveLength(1)
    expect(merged.smartButtons[0].label).toBe('Invoices')
  })
})

// ─── set_attribute ──────────────────────────────────────────

describe('ViewMerger — set_attribute', () => {
  it('sets a top-level attribute', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext1', viewId: 'v1', module: 'test', sequence: 10,
        operations: [
          { op: 'set_attribute', key: 'title', value: 'CRM Leads Extended' },
        ],
      },
    ])
    expect(merged.title).toBe('CRM Leads Extended')
  })
})

// ─── Sequence ordering ──────────────────────────────────────

describe('ViewMerger — sequence ordering', () => {
  it('applies extensions in sequence order', () => {
    const merged = ViewMerger.merge(parentView(), [
      {
        id: 'ext2', viewId: 'v1', module: 'later', sequence: 20,
        operations: [
          { op: 'modify_field', field: 'name', values: { label: 'Full Name' } },
        ],
      },
      {
        id: 'ext1', viewId: 'v1', module: 'first', sequence: 5,
        operations: [
          { op: 'modify_field', field: 'name', values: { label: 'Name', placeholder: 'Enter name' } },
        ],
      },
    ])
    // ext1 (seq 5) runs first, ext2 (seq 20) runs second — label overwritten
    expect(merged.fields.name.label).toBe('Full Name')
    expect(merged.fields.name.placeholder).toBe('Enter name') // from ext1, not overwritten
  })
})
