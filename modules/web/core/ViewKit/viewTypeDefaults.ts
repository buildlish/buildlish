import { ViewTypeRegistry } from './ViewTypeRegistry'
import { ListView } from '@/components/views/list/ListView'
import { FormView } from '@/components/views/form/FormView'
import { KanbanView } from '@/components/views/kanban/KanbanView'
import { CalendarView } from '@/components/views/calendar/CalendarView'
import { DashboardView } from '@/components/views/dashboard/DashboardView'
import { TreeView } from '@/components/views/tree/TreeView'
import { GanttView } from '@/components/views/gantt/GanttView'
import { PivotView } from '@/components/views/pivot/PivotView'
import { GalleryView } from '@/components/views/gallery/GalleryView'
import { GraphView } from '@/components/views/graph/GraphView'
import { MapView } from '@/components/views/map/MapView'
import { TimelineView } from '@/components/views/activity/TimelineView'
import { SearchView } from '@/components/views/search/SearchView'
import { ReportView } from '@/components/views/report/ReportView'

/**
 * Migrates the 14 built-in view types from raw ComponentRegistry
 * defaults to first-class ViewTypeRegistry registrations.
 *
 * Capabilities are derived from how the existing ViewRenderer treats
 * each type today (NAVIGABLE_TYPES, FILL_HEIGHT_TYPES, SEARCHABLE_TYPES,
 * etc.) — keeping behavior identical while making the metadata
 * inspectable.
 *
 * Called from bootstrap.ts after the legacy `registerBuiltinViews()`
 * step so existing consumers see no change. New consumers should
 * read from ViewTypeRegistry going forward.
 */
export function registerBuiltinViewTypes(): void {
  ViewTypeRegistry.registerAll([
    {
      id: 'list',
      label: 'List',
      icon: 'list',
      component: ListView,
      sequence: 10,
      capabilities: {
        navigable: true, fillHeight: false, searchable: true,
        supportsCreate: true, supportsEdit: true, supportsDelete: true,
        canBeDefault: true,
      },
      slots: [
        'slot.view.list.toolbar.left', 'slot.view.list.toolbar.right',
        'slot.view.list.row.action', 'slot.view.list.bulk.action',
        'slot.view.list.empty', 'slot.view.list.footer',
      ],
    },
    {
      id: 'kanban',
      label: 'Board',
      icon: 'columns',
      component: KanbanView,
      sequence: 20,
      capabilities: {
        navigable: true, fillHeight: true, searchable: true,
        supportsCreate: true, supportsEdit: true,
        canBeDefault: true,
      },
      slots: [
        'slot.view.kanban.toolbar.left', 'slot.view.kanban.toolbar.right',
        'slot.view.kanban.column.header', 'slot.view.kanban.card.body',
        'slot.view.kanban.card.action', 'slot.view.kanban.empty',
      ],
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: 'calendar',
      component: CalendarView,
      sequence: 30,
      capabilities: {
        navigable: true, fillHeight: true, searchable: true,
        supportsCreate: true,
        canBeDefault: true,
      },
      slots: [
        'slot.view.calendar.toolbar.left', 'slot.view.calendar.toolbar.right',
        'slot.view.calendar.event.badge', 'slot.view.calendar.day.header',
        'slot.view.calendar.empty',
      ],
    },
    {
      id: 'gantt',
      label: 'Gantt',
      icon: 'gantt-chart',
      component: GanttView,
      sequence: 40,
      capabilities: {
        navigable: true, fillHeight: true, searchable: true,
        supportsEdit: true,
        canBeDefault: true,
      },
      slots: [
        'slot.view.gantt.toolbar.left', 'slot.view.gantt.toolbar.right',
        'slot.view.gantt.bar.label', 'slot.view.gantt.empty',
      ],
    },
    {
      id: 'tree',
      label: 'Tree',
      icon: 'git-branch',
      component: TreeView,
      sequence: 50,
      capabilities: {
        navigable: true, fillHeight: false, searchable: true,
        supportsCreate: true, supportsEdit: true, supportsDelete: true,
      },
      slots: ['slot.view.tree.node.action', 'slot.view.tree.node.icon'],
    },
    {
      id: 'gallery',
      label: 'Gallery',
      icon: 'image',
      component: GalleryView,
      sequence: 60,
      capabilities: {
        navigable: true, fillHeight: false, searchable: true,
        canBeDefault: true,
      },
      slots: ['slot.view.gallery.card', 'slot.view.gallery.card.action'],
    },
    {
      id: 'map',
      label: 'Map',
      icon: 'map-pin',
      component: MapView,
      sequence: 70,
      capabilities: {
        navigable: true, fillHeight: true, searchable: true,
      },
      slots: ['slot.view.map.marker', 'slot.view.map.popup'],
    },
    {
      id: 'pivot',
      label: 'Pivot',
      icon: 'table-2',
      component: PivotView,
      sequence: 80,
      capabilities: { searchable: false },
      slots: ['slot.view.pivot.header', 'slot.view.pivot.cell.action'],
    },
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'layout-grid',
      component: DashboardView,
      sequence: 90,
      capabilities: { canBeDefault: true },
      slots: ['slot.view.dashboard.toolbar', 'slot.view.dashboard.widget', 'slot.view.dashboard.empty'],
    },
    {
      id: 'graph',
      label: 'Graph',
      icon: 'bar-chart-3',
      component: GraphView,
      sequence: 100,
      capabilities: { canBeDefault: true },
      slots: ['slot.view.graph.toolbar'],
    },
    {
      id: 'activity',
      label: 'Activity',
      icon: 'activity',
      component: TimelineView,
      sequence: 110,
      capabilities: { navigable: true, searchable: true },
      slots: ['slot.view.activity.feed.item', 'slot.view.activity.header'],
    },
    {
      id: 'search',
      label: 'Search',
      icon: 'search',
      component: SearchView,
      sequence: 120,
      capabilities: { searchable: true },
      slots: ['slot.view.search.result.row', 'slot.view.search.result.empty'],
    },
    {
      id: 'report',
      label: 'Report',
      icon: 'clipboard-list',
      component: ReportView,
      sequence: 130,
      capabilities: { canBeDefault: true },
      slots: ['slot.view.report.header', 'slot.view.report.footer'],
    },
    {
      id: 'form',
      label: 'Form',
      icon: 'file-text',
      component: FormView,
      sequence: 140,
      capabilities: {
        supportsCreate: true, supportsEdit: true, supportsDelete: true,
      },
      slots: [
        'slot.view.form.header', 'slot.view.form.sidebar.top',
        'slot.view.form.sidebar.bottom', 'slot.view.form.tabs.before',
        'slot.view.form.tabs.after', 'slot.view.form.actions',
        'slot.view.form.footer',
      ],
    },
  ])
}
