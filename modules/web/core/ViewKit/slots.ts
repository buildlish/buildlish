/**
 * View Kit — documented slot contract.
 *
 * Each built-in view exposes a small set of named slot points. Modules
 * inject content via `ComponentRegistry.slot(slotName, Component)` and
 * the view renders the result with `<ViewSlot name="..." />`.
 *
 * Slot names follow the pattern:
 *   `slot.view.{viewType}.{location}`
 *
 * Model-scoped overrides:
 *   `slot.view.list.toolbar.left:crm_leads`
 *   `slot.view.list.toolbar.left:projects:persona:dealer`
 *
 * This file is the *contract*. Adding a slot here without wiring the
 * corresponding `<ViewSlot>` call in the view is a bug — the slot
 * inspector in Studio reads this list to discover what's available.
 */

export const ViewSlots = {
  // ── List ────────────────────────────────────────────────────────────
  LIST_TOOLBAR_LEFT:    'slot.view.list.toolbar.left',
  LIST_TOOLBAR_RIGHT:   'slot.view.list.toolbar.right',
  LIST_ROW_ACTION:      'slot.view.list.row.action',
  LIST_BULK_ACTION:     'slot.view.list.bulk.action',
  LIST_EMPTY:           'slot.view.list.empty',
  LIST_FOOTER:          'slot.view.list.footer',

  // ── Form ────────────────────────────────────────────────────────────
  FORM_HEADER:          'slot.view.form.header',
  FORM_SIDEBAR_TOP:     'slot.view.form.sidebar.top',
  FORM_SIDEBAR_BOTTOM:  'slot.view.form.sidebar.bottom',
  FORM_TABS_BEFORE:     'slot.view.form.tabs.before',
  FORM_TABS_AFTER:      'slot.view.form.tabs.after',
  FORM_ACTIONS:         'slot.view.form.actions',
  FORM_FOOTER:          'slot.view.form.footer',

  // ── Kanban ──────────────────────────────────────────────────────────
  KANBAN_TOOLBAR_LEFT:  'slot.view.kanban.toolbar.left',
  KANBAN_TOOLBAR_RIGHT: 'slot.view.kanban.toolbar.right',
  KANBAN_COLUMN_HEADER: 'slot.view.kanban.column.header',
  KANBAN_CARD_BODY:     'slot.view.kanban.card.body',
  KANBAN_CARD_ACTION:   'slot.view.kanban.card.action',
  KANBAN_EMPTY:         'slot.view.kanban.empty',

  // ── Calendar ────────────────────────────────────────────────────────
  CALENDAR_TOOLBAR_LEFT:  'slot.view.calendar.toolbar.left',
  CALENDAR_TOOLBAR_RIGHT: 'slot.view.calendar.toolbar.right',
  CALENDAR_EVENT_BADGE:   'slot.view.calendar.event.badge',
  CALENDAR_DAY_HEADER:    'slot.view.calendar.day.header',
  CALENDAR_EMPTY:         'slot.view.calendar.empty',

  // ── Gantt ───────────────────────────────────────────────────────────
  GANTT_TOOLBAR_LEFT:   'slot.view.gantt.toolbar.left',
  GANTT_TOOLBAR_RIGHT:  'slot.view.gantt.toolbar.right',
  GANTT_BAR_LABEL:      'slot.view.gantt.bar.label',
  GANTT_EMPTY:          'slot.view.gantt.empty',

  // ── Dashboard ───────────────────────────────────────────────────────
  DASHBOARD_TOOLBAR:    'slot.view.dashboard.toolbar',
  DASHBOARD_WIDGET:     'slot.view.dashboard.widget',
  DASHBOARD_EMPTY:      'slot.view.dashboard.empty',

  // ── Gallery / Map / Tree / Activity / Pivot / Graph / Search / Report ─
  GALLERY_CARD:         'slot.view.gallery.card',
  GALLERY_CARD_ACTION:  'slot.view.gallery.card.action',

  MAP_MARKER:           'slot.view.map.marker',
  MAP_POPUP:            'slot.view.map.popup',

  TREE_NODE_ACTION:     'slot.view.tree.node.action',
  TREE_NODE_ICON:       'slot.view.tree.node.icon',

  ACTIVITY_FEED_ITEM:   'slot.view.activity.feed.item',
  ACTIVITY_HEADER:      'slot.view.activity.header',

  PIVOT_HEADER:         'slot.view.pivot.header',
  PIVOT_CELL_ACTION:    'slot.view.pivot.cell.action',

  GRAPH_TOOLBAR:        'slot.view.graph.toolbar',

  SEARCH_RESULT_ROW:    'slot.view.search.result.row',
  SEARCH_RESULT_EMPTY:  'slot.view.search.result.empty',

  REPORT_HEADER:        'slot.view.report.header',
  REPORT_FOOTER:        'slot.view.report.footer',

  // ── Universal (any view) ────────────────────────────────────────────
  /** Above the entire view, between WorkbenchHeader and the view body. */
  UNIVERSAL_HEADER:     'slot.view.universal.header',
  /** Below the entire view, sticky if the view scrolls. */
  UNIVERSAL_FOOTER:     'slot.view.universal.footer',
  /** Floating action button slot — bottom-right of the viewport. */
  UNIVERSAL_FAB:        'slot.view.universal.fab',
} as const

export type ViewSlotName = (typeof ViewSlots)[keyof typeof ViewSlots]

/** Look up every slot a view type advertises. Used by the Studio
 *  slot inspector to render the "what can I extend?" picker. */
export function slotsForViewType(viewType: string): string[] {
  const prefix = `slot.view.${viewType}.`
  return Object.values(ViewSlots).filter(
    (s) => s.startsWith(prefix) || s.startsWith('slot.view.universal.'),
  )
}
