# View Kit

First-class registry for **view types** plus a documented slot vocabulary so any module can ship a new view type (`view.bento`, `view.timeline-3d`, `view.split-screen`) or inject content into any view's slots — without forking core.

## What's in the kit

| Surface | Purpose |
|---|---|
| `registerViewType({…})` | Public SDK — register a new view type with metadata, capabilities, and slot vocabulary |
| `ViewTypeRegistry` | Underlying registry (read, has, get capability, etc.) |
| `ViewSlots` | Typed constant map of every documented slot name |
| `<ViewSlot name="…" />` | Typed slot helper for view authors |
| `<ActiveView resolveModel={…} />` | Primitive that connects a Shell to the View system |
| `slotsForViewType(type)` | Returns every slot a given view type advertises |

The kit sits **on top** of the existing `ComponentRegistry`. Registering a view type also calls `ComponentRegistry.registerDefault('view.{id}', component)` so the legacy `ViewRenderer` and every existing override path keep working unchanged.

## Ship a new view type

```tsx
// modules/<your-module>/views/BentoView.tsx
import { registerViewType } from '@/core/ViewKit'

export function BentoView({ definition, token, onNavigate }) {
  // ... your view implementation
}

registerViewType({
  id: 'bento',
  label: 'Bento',
  icon: 'grid-3x3',
  component: BentoView,
  capabilities: {
    navigable: true,
    fillHeight: false,
    searchable: true,
    canBeDefault: true,
  },
  slots: ['slot.view.bento.card', 'slot.view.bento.toolbar'],
})
```

Any `View` definition can now use `type: 'bento'` and the renderer picks up your component automatically. The Workbench tab strip + view-type picker pick up the label and icon from the registration.

## Inject into a slot

```tsx
import { ComponentRegistry } from '@/core/ComponentRegistry'
import { ViewSlots } from '@/core/ViewKit'

ComponentRegistry.slot(ViewSlots.LIST_TOOLBAR_LEFT, MyExtraButton, {
  priority: 20,
  module: 'crm',
})

// Scoped to a model:
ComponentRegistry.slot('slot.view.list.toolbar.left:crm_leads', LeadFilter)

// Scoped to a persona on a model:
ComponentRegistry.slot(
  'slot.view.list.toolbar.left:crm_leads:persona:sales_manager',
  SalesManagerExtras,
)
```

## Consume slots inside your view

```tsx
import { ViewSlot, ViewSlots } from '@/core/ViewKit'

export function MyListView({ definition, token }) {
  return (
    <div>
      <div className="toolbar">
        <ViewSlot
          name={ViewSlots.LIST_TOOLBAR_LEFT}
          context={{ model: definition.model }}
          slotProps={{ definition, token }}
        />
        <ViewSlot
          name={ViewSlots.LIST_TOOLBAR_RIGHT}
          context={{ model: definition.model }}
          slotProps={{ definition, token }}
        />
      </div>

      {/* rows */}

      <ViewSlot
        name={ViewSlots.LIST_FOOTER}
        context={{ model: definition.model }}
        layout="row"
      />
    </div>
  )
}
```

## Connect a shell to views

The Shell Kit's `<WorkbenchShell>` uses this primitive to mount the active view:

```tsx
import { ActiveView } from '@/core/ViewKit'

<ActiveView
  resolveModel={(sidebarId, railId) => {
    if (sidebarId === 'project.1') return { model: 'projects', viewType: 'list' }
    if (sidebarId === 'inbox')     return { model: 'inbox', viewType: 'activity' }
    return null
  }}
  fallback={<EmptyState title="Pick something to view" />}
/>
```

`ActiveView` reads `activeSidebarId` + `activeRailId` + `activeTabId` from the workbench store, calls your `resolveModel`, then delegates to the existing `<ViewRenderer>`. When `activeTabId` is set (a tab click in `<WorkbenchHeader>`), it overrides the default view type from `resolveModel` — that's how tab switching works end-to-end with zero extra wiring.

## Slot vocabulary

Every built-in view type advertises its slots in `ViewSlots`:

| View type | Slots |
|---|---|
| list | toolbar.left, toolbar.right, row.action, bulk.action, empty, footer |
| kanban | toolbar.left, toolbar.right, column.header, card.body, card.action, empty |
| form | header, sidebar.top, sidebar.bottom, tabs.before, tabs.after, actions, footer |
| calendar | toolbar.left, toolbar.right, event.badge, day.header, empty |
| gantt | toolbar.left, toolbar.right, bar.label, empty |
| dashboard | toolbar, widget, empty |
| gallery | card, card.action |
| map | marker, popup |
| tree | node.action, node.icon |
| activity | feed.item, header |
| pivot | header, cell.action |
| graph | toolbar |
| search | result.row, result.empty |
| report | header, footer |
| **universal** (any view) | header, footer, fab |

`slotsForViewType('list')` returns the list above for `list` — useful for "what can I extend?" pickers in admin tooling.

## What this PR deliberately does NOT do

- **Does not rewrite `<ViewRenderer>`.** It's stable, complex, and already on the critical path. The View Kit layers metadata on top; the renderer keeps doing what it does.
- **Does not migrate every existing view to use `<ViewSlot>` internally.** The slot names are now documented; the actual `<ViewSlot>` calls inside the built-in views land incrementally as we touch each view in future PRs.
- **Theme tokens** land in PR 3 (Theme Kit).
- **JSON page composition** lands in PR 4 (Page Kit).
