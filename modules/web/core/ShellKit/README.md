# Shell Kit

Composable layout primitives for building admin shells. The kit is the foundation that lets any module — or any tenant — assemble a shell that looks like ClickUp, Linear, Notion, or something brand new, without forking core.

## What's in the kit

| Primitive | What it is |
|---|---|
| `<Shell>` | Top-level layout container; flex row with theme tokens |
| `<IconRail>` | Left icon strip; reads from `RailRegistry` |
| `<ContextSidebar>` | Second column; renders `SidebarSectionRegistry` entries for the active rail |
| `<TopBar>` | Horizontal top strip with `left` / `center` / `right` slots |
| `<WorkbenchHeader>` | Breadcrumb + view-type tabs + right-side actions |
| `<ViewToolbar>` | Per-view chip toolbar (Group, Filter, Columns, Customize, Add) |
| `<Workbench>` / `<WorkbenchBody>` | Content column + inner scroll container |

Sub-components: `<Breadcrumb>`, `<ChipButton>`, `<PrimaryChip>`, `<ContextSidebarHeader>`.

| Registry | Holds |
|---|---|
| `RailRegistry` | Top-level icon-rail items |
| `SidebarSectionRegistry` | Per-rail sidebar sections (lists or custom renderers) |

| Hook | Returns |
|---|---|
| `useWorkbenchStore` | Active rail / sidebar / tab + per-view toolbar state |

For per-component overrides (e.g. swap the row layout in a list view, inject a slot into the form sidebar), keep using the existing `ComponentRegistry` — the kit's registries are for *structural* slots; `ComponentRegistry` is for *component-level* overrides.

## Composing a shell

```tsx
import {
  Shell, IconRail, ContextSidebar, ContextSidebarHeader, TopBar,
  WorkbenchHeader, Breadcrumb, ViewToolbar, ChipButton, PrimaryChip,
  Workbench, WorkbenchBody,
  RailRegistry, SidebarSectionRegistry,
} from '@/core/ShellKit'
import { Home, Bot, Users } from 'lucide-react'

RailRegistry.register({ id: 'home', label: 'Home', icon: Home, sequence: 10 })
RailRegistry.register({ id: 'ai',   label: 'AI',   icon: Bot,  sequence: 20 })

SidebarSectionRegistry.register({
  id: 'home.inbox',
  railId: 'home',
  items: [
    { id: 'inbox',    label: 'Inbox' },
    { id: 'my-tasks', label: 'My Tasks' },
  ],
})

export function MyShell() {
  return (
    <Shell>
      <IconRail />
      <ContextSidebar header={<ContextSidebarHeader title="Home" onCreate={() => {}} />} />
      <Workbench>
        <TopBar left={<WorkspaceSwitcher />} right={<UserAvatar />} />
        <WorkbenchHeader
          breadcrumb={<Breadcrumb path={['Team Space', 'Project 1']} />}
          tabs={[
            { id: 'list',  label: 'List' },
            { id: 'board', label: 'Board' },
          ]}
          actions={<><ChipButton icon="bot" label="Agents" /><ChipButton icon="share-2" label="Share" /></>}
        />
        <ViewToolbar
          left={<PrimaryChip icon="layers" label="Group: Status" />}
          right={<PrimaryChip icon="plus" label="Add Task" />}
        />
        <WorkbenchBody><ActiveView /></WorkbenchBody>
      </Workbench>
    </Shell>
  )
}
```

Then register the shell so a persona can mount it:

```tsx
// modules/<your-module>/shells/MyShell.tsx
export const shellCode = 'my-shell'
export const label = 'My custom shell'
export default function MyShell() { /* … */ }
```

The bootstrap auto-discovery does the rest. A persona with `shellCode: 'my-shell'` will land here on login.

## State model

Everything visual derives from a single store:

```ts
const { activeRailId, activeSidebarId, activeTabId, viewToolbar } = useWorkbenchStore()
```

The three columns are pure functions of this state. Changing rail resets sidebar selection; changing sidebar resets the active view-type tab; this is intentional to avoid the "two valid combinations" flicker bug.

Use the bulk `navigate({ rail, sidebar, tab, toolbar })` setter for deep-link / "open record" flows so the UI re-renders once.

## Theming

Primitives consume CSS variables (`--shell-bg`, `--shell-rail-bg`, `--shell-accent`, …) defined on `<Shell>`. The defaults render a dark ClickUp-style look. Override via the `theme` and `tone` props, or wait for PR #3 — the Theme Kit — which wires the open-design token catalog and adds a `<ThemeProvider>` so a tenant can pick a theme without touching component code.

## What's next (other kits)

- **View Kit** — first-class `registerViewType()` SDK + documented slots per view type
- **Theme Kit** — open-design tokens + `<ThemeProvider>` + 10 curated themes
- **Page Kit** — JSON-defined page composition; Mosaic blocks usable in admin pages
