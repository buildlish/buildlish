import React, { useEffect } from 'react'
import {
  Home, ListChecks, Bot, Users, FileText, LayoutDashboard,
  Layers as Whiteboard, ClipboardList, Film, Trophy, Clock,
  Grid3x3, UserPlus, ArrowUpCircle, Search, Bell, Video,
  Share2, ListIcon, Columns, Calendar, GanttChart, Table as TableIcon,
  Sparkles, Workflow, MessageSquare, Star, Hash, Plus,
} from 'lucide-react'
import {
  Shell, IconRail, ContextSidebar, ContextSidebarHeader, TopBar,
  WorkbenchHeader, Breadcrumb, ViewToolbar, ChipButton, PrimaryChip,
  Workbench, WorkbenchBody,
  RailRegistry, SidebarSectionRegistry, useWorkbenchStore,
} from '@/core/ShellKit'
import { useCurrentUser, useAuth } from '@/core/AppContext'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'

/**
 * WorkbenchShell — the reference triple-column shell built entirely
 * from the Shell Kit primitives. Mirrors the ClickUp / Linear layout
 * pattern (icon rail · context sidebar · workbench with header +
 * view toolbar) so it doubles as a working showcase of what the kit
 * can do.
 *
 * Auto-discovered by bootstrap.ts via `modules/*\/shells/*.tsx` →
 * filename `WorkbenchShell.tsx` becomes shellCode `workbench`.
 * A persona pointing at `shellCode: 'workbench'` will mount this
 * shell instead of the legacy AppShell.
 *
 * The bootstrap fills the rail + sidebar registries with demo entries
 * so the shell renders something useful even with zero customisation.
 * Real modules will register their own rail items / sections — these
 * defaults are just the starting set.
 *
 * What's intentionally NOT in here yet (lands in subsequent PRs):
 *   - Routing to actual View definitions (PR #2 wires the View Kit)
 *   - Real data in sidebar trees (currently demo nodes)
 *   - Theme switching (PR #3 — Theme Kit)
 *   - Block-based page composition (PR #4 — Page Kit)
 */

export const shellCode = 'workbench'
export const label = 'Workbench (triple-column)'

let railSeeded = false
function seedDefaults() {
  if (railSeeded) return
  railSeeded = true

  // ── Icon rail — top-level destinations ─────────────────────────
  RailRegistry.register({ id: 'home',       label: 'Home',       icon: Home,             sequence: 10, slot: 'middle' })
  RailRegistry.register({ id: 'planner',    label: 'Planner',    icon: Calendar,         sequence: 20, slot: 'middle' })
  RailRegistry.register({ id: 'ai',         label: 'AI',         icon: Bot,              sequence: 30, slot: 'middle' })
  RailRegistry.register({ id: 'teams',      label: 'Teams',      icon: Users,            sequence: 40, slot: 'middle' })
  RailRegistry.register({ id: 'docs',       label: 'Docs',       icon: FileText,         sequence: 50, slot: 'middle' })
  RailRegistry.register({ id: 'dashboards', label: 'Dashboards', icon: LayoutDashboard,  sequence: 60, slot: 'middle' })
  RailRegistry.register({ id: 'whiteboards',label: 'Whiteboards',icon: Whiteboard,       sequence: 70, slot: 'middle' })
  RailRegistry.register({ id: 'forms',      label: 'Forms',      icon: ClipboardList,    sequence: 80, slot: 'middle' })
  RailRegistry.register({ id: 'clips',      label: 'Clips',      icon: Film,             sequence: 90, slot: 'middle' })
  RailRegistry.register({ id: 'goals',      label: 'Goals',      icon: Trophy,           sequence: 100, slot: 'middle' })
  RailRegistry.register({ id: 'timesheets', label: 'Timesheets', icon: Clock,            sequence: 110, slot: 'middle' })
  RailRegistry.register({ id: 'more',       label: 'More',       icon: Grid3x3,          sequence: 120, slot: 'middle' })

  RailRegistry.register({ id: 'invite',     label: 'Invite',     icon: UserPlus,         sequence: 10, slot: 'bottom' })
  RailRegistry.register({ id: 'upgrade',    label: 'Upgrade',    icon: ArrowUpCircle,    sequence: 20, slot: 'bottom' })

  // ── Sidebar sections — per rail ────────────────────────────────
  // Home rail
  SidebarSectionRegistry.register({
    id: 'home.shortcuts',
    railId: 'home',
    sequence: 10,
    items: [
      { id: 'inbox',         label: 'Inbox',         icon: 'inbox' },
      { id: 'replies',       label: 'Replies',       icon: 'reply' },
      { id: 'assigned',      label: 'Assigned Comments', icon: 'at-sign' },
      { id: 'my-tasks',      label: 'My Tasks',      icon: 'list-checks' },
      { id: 'more',          label: 'More',          icon: 'more-horizontal' },
    ],
  })
  SidebarSectionRegistry.register({
    id: 'home.favorites',
    railId: 'home',
    label: 'Favorites',
    icon: Star,
    sequence: 20,
    collapsible: true,
    defaultExpanded: true,
    items: [],
  })
  SidebarSectionRegistry.register({
    id: 'home.channels',
    railId: 'home',
    label: 'Channels',
    icon: Hash,
    sequence: 30,
    collapsible: true,
    defaultExpanded: true,
    items: [
      { id: 'general',  label: 'General',  icon: Hash },
      { id: 'welcome',  label: 'Welcome',  icon: Hash },
    ],
  })
  SidebarSectionRegistry.register({
    id: 'home.dms',
    railId: 'home',
    label: 'Direct Messages',
    icon: MessageSquare,
    sequence: 40,
    collapsible: true,
    defaultExpanded: true,
    items: [
      { id: 'onboarding', label: 'Onboarding Assistant', icon: Bot, badge: 1 },
      { id: 'me',         label: 'You',                  icon: Users },
    ],
  })
  SidebarSectionRegistry.register({
    id: 'home.spaces',
    railId: 'home',
    label: 'Spaces',
    sequence: 50,
    collapsible: true,
    defaultExpanded: true,
    items: [
      {
        id: 'space.all',
        label: 'All Tasks',
        icon: Sparkles,
        children: [],
      },
      {
        id: 'space.team',
        label: 'Team Space',
        icon: Users,
        children: [
          { id: 'project.1', label: 'Project 1', icon: ListChecks, badge: 3 },
          { id: 'project.2', label: 'Project 2', icon: ListChecks, badge: 3 },
          { id: 'project.docs', label: 'Team Docs', icon: FileText },
        ],
      },
    ],
  })

  // AI rail — separate sidebar layout
  SidebarSectionRegistry.register({
    id: 'ai.tools',
    railId: 'ai',
    label: 'Assistants',
    sequence: 10,
    items: [
      { id: 'ai.ask',       label: 'Ask AI',          icon: Bot },
      { id: 'ai.workflows', label: 'Workflows',       icon: Workflow },
      { id: 'ai.tools',     label: 'Tools',           icon: Sparkles },
    ],
  })

  // Planner rail
  SidebarSectionRegistry.register({
    id: 'planner.calendars',
    railId: 'planner',
    label: 'Calendars',
    sequence: 10,
    items: [
      { id: 'planner.my',    label: 'My calendar', icon: Calendar },
      { id: 'planner.team',  label: 'Team',        icon: Users },
    ],
  })
}

// ── The shell itself ────────────────────────────────────────────────

const TABS = [
  { id: 'list',     label: 'List',     icon: ListIcon },
  { id: 'board',    label: 'Board',    icon: Columns },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'gantt',    label: 'Gantt',    icon: GanttChart },
  { id: 'table',    label: 'Table',    icon: TableIcon },
]

const WorkbenchShell: React.FC = () => {
  const user = useCurrentUser()
  const { logout } = useAuth()
  const railId    = useWorkbenchStore((s) => s.activeRailId)
  const sidebarId = useWorkbenchStore((s) => s.activeSidebarId)
  const navigate  = useWorkbenchStore((s) => s.navigate)

  // Seed on first mount + select a default rail so the sidebar has
  // something to show out of the box.
  useEffect(() => {
    seedDefaults()
    if (!useWorkbenchStore.getState().activeRailId) {
      navigate({ rail: 'home', tab: 'list' })
    }
  }, [navigate])

  const initial = (user?.displayName || user?.username || user?.email || '?').charAt(0).toUpperCase()

  // Derive a breadcrumb-friendly path. Real shells will derive this
  // from the active sidebar item's full route — for the demo we just
  // show the rail label + sidebar id.
  const breadcrumbPath: string[] = []
  if (railId)    breadcrumbPath.push(capitalize(railId))
  if (sidebarId) breadcrumbPath.push(prettifyId(sidebarId))

  return (
    <Shell tone="dark">
      <IconRail
        brand={
          <button
            className="w-9 h-9 rounded-lg bg-emerald-500 text-white flex items-center justify-center text-[13px] font-bold"
            title="Workspace"
          >
            T
          </button>
        }
      />

      <ContextSidebar
        header={
          <ContextSidebarHeader
            title={capitalize(railId || 'Home')}
            onSearch={() => {}}
            onCreate={() => {}}
          />
        }
      />

      <Workbench>
        {/* Global topbar — workspace + search + utilities */}
        <TopBar
          left={
            <button className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-[var(--shell-rail-active-bg)] text-[13px]">
              <span className="w-5 h-5 rounded bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center">T</span>
              <span>Tedred</span>
            </button>
          }
          center={
            <div className="w-full max-w-md">
              <div className="flex items-center gap-2 h-7 px-2.5 rounded-md bg-[var(--shell-sidebar-bg)] border border-[var(--shell-border)] text-[12.5px] text-[var(--shell-muted)]">
                <Search size={12} />
                <span className="flex-1">Search</span>
                <kbd className="text-[10px] font-mono px-1 py-0.5 rounded bg-[var(--shell-border)]">⌘K</kbd>
              </div>
            </div>
          }
          right={
            <>
              <IconButton icon={Bell} title="Notifications" />
              <IconButton icon={Video} title="Video" />
              <IconButton icon={Share2} title="Share" />
              <Avatar className="h-7 w-7">
                <AvatarFallback className="bg-[var(--shell-accent)] text-[var(--shell-accent-fg)] text-[11px]">{initial}</AvatarFallback>
              </Avatar>
            </>
          }
        />

        {/* Per-view header — breadcrumb + view tabs + right-side actions */}
        <WorkbenchHeader
          breadcrumb={<Breadcrumb path={breadcrumbPath.length ? breadcrumbPath : ['Home']} />}
          tabs={TABS}
          onAddTab={() => {}}
          actions={
            <>
              <ChipButton icon="bot"      label="Agents"   onClick={() => {}} />
              <ChipButton icon="zap"      label="Automate" onClick={() => {}} />
              <ChipButton icon="sparkles" label="Ask AI"   onClick={() => {}} />
              <ChipButton icon="share-2"  label="Share"    onClick={() => {}} />
            </>
          }
        />

        {/* View-level toolbar */}
        <ViewToolbar
          left={
            <>
              <PrimaryChip icon="layers"      label="Group: Status" />
              <ChipButton  icon="git-branch"  label="Subtasks" />
              <ChipButton  icon="columns"     label="Columns" />
            </>
          }
          right={
            <>
              <ChipButton icon="filter"   label="Filter" />
              <ChipButton icon="x-circle" label="Closed" />
              <ChipButton icon="user"     label="Assignee" />
              <ChipButton icon="search"   title="Search in view" />
              <ChipButton icon="settings" label="Customize" />
              <PrimaryChip icon="plus"    label="Add Task" />
            </>
          }
        />

        {/* Body — placeholder until PR #2 wires the View Kit. */}
        <WorkbenchBody>
          <DemoListBody />
        </WorkbenchBody>
      </Workbench>

      {/* Sign-out shortcut for the demo — replaced by UserMenu in PR #2. */}
      <button
        onClick={logout}
        title="Sign out"
        className="hidden"
        aria-hidden
      />
    </Shell>
  )
}

export default WorkbenchShell

// ── Demo body — shows the toolbar/chrome is wired without depending
//    on the View Kit yet. Replaced in PR #2 with the real ViewRenderer.

const DemoListBody: React.FC = () => {
  return (
    <div className="p-4 max-w-5xl">
      <div className="text-[12px] uppercase tracking-[0.12em] font-semibold text-[var(--shell-muted)] mb-3">
        TO DO &nbsp; <span className="text-[var(--shell-fg)] tabular-nums">3</span>
      </div>
      <div className="rounded-lg border border-[var(--shell-border)] overflow-hidden">
        <div className="grid grid-cols-[1fr_120px_120px_120px_120px_60px] gap-4 px-4 py-2 text-[11px] uppercase tracking-wider text-[var(--shell-muted)] border-b border-[var(--shell-border)]">
          <div>Name</div>
          <div>Assignee</div>
          <div>Due date</div>
          <div>Priority</div>
          <div>Status</div>
          <div>Comments</div>
        </div>
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="grid grid-cols-[1fr_120px_120px_120px_120px_60px] gap-4 px-4 py-2.5 text-[13px] border-b border-[var(--shell-border)] last:border-b-0 hover:bg-[var(--shell-rail-active-bg)]"
          >
            <div className="text-[var(--shell-fg)]">Task {n}</div>
            <div className="text-[var(--shell-muted)]">—</div>
            <div className="text-[var(--shell-muted)]">—</div>
            <div className="text-[var(--shell-muted)]">—</div>
            <div>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] border border-[var(--shell-border)] text-[var(--shell-muted)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--shell-muted)]" /> TO DO
              </span>
            </div>
            <div className="text-[var(--shell-muted)]">—</div>
          </div>
        ))}
        <button className="w-full px-4 py-2.5 text-left text-[13px] text-[var(--shell-muted)] hover:bg-[var(--shell-rail-active-bg)] hover:text-[var(--shell-fg)] flex items-center gap-2">
          <Plus size={13} /> Add Task
        </button>
      </div>
    </div>
  )
}

// ── Tiny inline helpers ─────────────────────────────────────────────

const IconButton: React.FC<{ icon: React.ComponentType<{ size?: number }>; title: string }> = ({ icon: Icon, title }) => (
  <Button variant="ghost" size="icon" title={title} className="h-7 w-7 text-[var(--shell-muted)] hover:text-[var(--shell-fg)]">
    <Icon size={14} />
  </Button>
)

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s
}

function prettifyId(id: string): string {
  return id.replace(/[._]/g, ' ').split(' ').map(capitalize).join(' ')
}
