/**
 * Tabs store — workspace multi-window state (Phase 1).
 *
 * Sits ABOVE the navigation store as a list of saved nav snapshots:
 * each tab is "what the navigation store looked like when this tab
 * was active". The currently-active tab IS the navigation store —
 * `syncFromNav()` writes every navigation change back into the active
 * tab's snapshot, and `activateTab()` replays a tab's snapshot into
 * the navigation store on switch.
 *
 * This wrapper-style design (instead of a destructive refactor of
 * `useNavigationStore`) is deliberate for Phase 1: it lets the dozens
 * of existing readers of `activeAppCode` / `activeMenuCode` /
 * `viewType` / `recordId` keep working unchanged, and means a single
 * `subscribe` on the nav store is all that's needed to keep tabs in
 * sync. Later phases can collapse the two stores once the tab UX is
 * settled and we know the right shape.
 *
 * Phase 1 scope:
 *   • Open / close / switch tabs
 *   • Auto-create the first tab from current nav state on mount
 *   • Sync active tab when the user navigates within it
 *
 * Out of scope (later phases):
 *   • Split panes (one TabGroup per pane)
 *   • Reorder via drag
 *   • Tab groups (auto by app, manual named)
 *   • Persistence across reloads
 */
import { create } from 'zustand'
import { useNavigationStore } from './navigation'

export interface ViewTab {
  id: string
  /** Nav snapshot — what loading this tab restores. */
  appCode: string | null
  menuCode: string | null
  viewType: string
  recordId?: string
  /** Display label, recomputed from menu/app/record on every sync so
   *  the strip reflects the latest record name etc. */
  label: string
  /** App color / icon cached for the tab chip — avoids a menu lookup
   *  per render and keeps the tab visible even if the apps list
   *  hasn't been refetched yet. */
  appColor?: string
  appIcon?: string
  /** Category name from the tab's app, cached at sync time. Drives
   *  the visual grouping in the strip — consecutive tabs sharing a
   *  category sit under one coloured rail. */
  category?: string
}

interface TabsState {
  tabs: ViewTab[]
  activeTabId: string | null

  /** Open a fresh tab pointed at the launcher (no app). Becomes
   *  active. The nav store is reset so the launcher renders. */
  openNewTab: () => void
  /** Switch to an existing tab. The tab's nav snapshot is replayed
   *  into the navigation store so `AppShellContent` renders the right
   *  view. */
  activateTab: (id: string) => void
  /** Remove a tab. If it was active, the neighbour (right preferred,
   *  then left) takes over; if no neighbours remain we fall back to
   *  the launcher. */
  closeTab: (id: string) => void
  /** Close every tab except `keepId`. Right-click → "Close others". */
  closeOthers: (keepId: string) => void
  /** Close every tab to the right of `pivotId`. Right-click → "Close
   *  to the right". Tabs to the left and the pivot itself stay open. */
  closeToTheRight: (pivotId: string) => void
  /** Clone a tab's snapshot into a brand-new tab inserted to the
   *  right of the source. Becomes active. */
  duplicateTab: (id: string) => void
  /** Reorder by index. Tab at `fromIndex` is removed and inserted at
   *  `toIndex` (post-removal index). Drives the drag-to-reorder UX. */
  reorderTabs: (fromIndex: number, toIndex: number) => void
  /**
   * Pull the current navigation state into the active tab. If no
   * tab is active yet AND the nav has a real destination, this also
   * creates the first tab — so the initial page-load lands the user
   * on a single tab matching their URL hash without any extra wiring
   * in the host.
   *
   * Called from a `useNavigationStore.subscribe` listener in the
   * AppShell, so any nav action (sidebar click, smart-button jump,
   * record open) automatically keeps the tab strip honest.
   */
  syncFromNav: () => void
}

function makeId(): string {
  return `tab_${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Pull a human-readable label for the current navigation context.
 * Prefers record name → menu name → app name → 'Untitled'. Kept here
 * (rather than on the tab) so re-renders pick up the latest record
 * name once it streams in from the form view.
 */
function deriveLabel(): string {
  const nav = useNavigationStore.getState()
  if (!nav.activeAppCode) return 'New tab'
  const app = nav.getActiveApp()
  const menu = nav.getActiveMenuItem()
  if (menu) {
    if (nav.viewType === 'form') {
      // The form view eagerly updates recordName via setRecordName;
      // for "new record" it stays undefined and we fall back to
      // "New <Menu>".
      return nav.recordName || `New ${menu.name || ''}`.trim() || 'New record'
    }
    return menu.name || menu.code || app?.name || 'Untitled'
  }
  return app?.name || 'Untitled'
}

function deriveAppMeta(): { appColor?: string; appIcon?: string; category?: string } {
  const app = useNavigationStore.getState().getActiveApp()
  return { appColor: app?.color, appIcon: app?.icon, category: app?.category }
}

export const useTabsStore = create<TabsState>((set, get) => ({
  tabs: [],
  activeTabId: null,

  openNewTab: () => {
    const id = makeId()
    set((s) => ({
      tabs: [
        ...s.tabs,
        {
          id,
          appCode: null,
          menuCode: null,
          viewType: 'list',
          recordId: undefined,
          label: 'New tab',
        },
      ],
      activeTabId: id,
    }))
    // Land the new tab on the launcher so the user can pick an app.
    useNavigationStore.getState().navigateToHome()
  },

  activateTab: (id) => {
    const tab = get().tabs.find((t) => t.id === id)
    if (!tab) return
    set({ activeTabId: id })
    const nav = useNavigationStore.getState()
    if (tab.appCode && tab.menuCode) {
      nav.navigateToAppMenu(tab.appCode, tab.menuCode)
      // navigateToAppMenu forces viewType='list'; restore form state
      // separately if the snapshot was on a record.
      if (tab.viewType === 'form') {
        nav.navigateToForm(tab.recordId)
      }
    } else if (tab.appCode) {
      nav.navigateToApp(tab.appCode)
    } else {
      nav.navigateToHome()
    }
  },

  closeTab: (id) => {
    const { tabs, activeTabId } = get()
    const idx = tabs.findIndex((t) => t.id === id)
    if (idx === -1) return
    const next = tabs.filter((t) => t.id !== id)
    set({ tabs: next })
    if (activeTabId !== id) return
    // Active tab closed — pick a neighbour. Right preferred (so close
    // doesn't "feel like going back"); fall back to left, then
    // launcher.
    const fallback = next[idx] || next[idx - 1] || null
    if (fallback) {
      get().activateTab(fallback.id)
    } else {
      set({ activeTabId: null })
      useNavigationStore.getState().navigateToHome()
    }
  },

  closeOthers: (keepId) => {
    const { tabs, activeTabId } = get()
    const keep = tabs.find((t) => t.id === keepId)
    if (!keep) return
    set({ tabs: [keep] })
    // If the active tab was one of the closed ones, hand activation
    // to the surviving tab so the content area doesn't blank out.
    if (activeTabId !== keepId) get().activateTab(keepId)
  },

  closeToTheRight: (pivotId) => {
    const { tabs, activeTabId } = get()
    const idx = tabs.findIndex((t) => t.id === pivotId)
    if (idx === -1) return
    const survivors = tabs.slice(0, idx + 1)
    const closed = tabs.slice(idx + 1)
    set({ tabs: survivors })
    // If the active tab was among the closed-right set, fall back to
    // the pivot rather than leaving a dangling activeTabId.
    if (activeTabId && closed.some((t) => t.id === activeTabId)) {
      get().activateTab(pivotId)
    }
  },

  duplicateTab: (id) => {
    const { tabs } = get()
    const idx = tabs.findIndex((t) => t.id === id)
    if (idx === -1) return
    const src = tabs[idx]!
    const clone: ViewTab = { ...src, id: makeId() }
    const next = [...tabs.slice(0, idx + 1), clone, ...tabs.slice(idx + 1)]
    set({ tabs: next, activeTabId: clone.id })
    // Replay the clone's snapshot into nav so the content actually
    // re-renders even though the snapshot is identical to the source
    // — without this the active tab silently jumps to the clone but
    // the view never re-mounts.
    get().activateTab(clone.id)
  },

  reorderTabs: (fromIndex, toIndex) => {
    const { tabs } = get()
    if (fromIndex === toIndex) return
    if (fromIndex < 0 || fromIndex >= tabs.length) return
    if (toIndex < 0 || toIndex > tabs.length) return
    const next = tabs.slice()
    const [moved] = next.splice(fromIndex, 1)
    if (!moved) return
    // After splice() the toIndex stays valid: callers always pass the
    // post-removal index (i.e. "drop before tab at index N in the
    // current list after pulling the dragged tab out"). Active tab
    // stays active — we never touch activeTabId here.
    next.splice(toIndex, 0, moved)
    set({ tabs: next })
  },

  syncFromNav: () => {
    const { activeTabId, tabs } = get()
    const nav = useNavigationStore.getState()
    const label = deriveLabel()
    const meta = deriveAppMeta()

    if (!activeTabId) {
      // First load — auto-create a tab matching the URL/hash unless
      // the user is on the bare launcher (no app), where a tab would
      // just be noise.
      if (!nav.activeAppCode) return
      const id = makeId()
      set({
        tabs: [
          ...tabs,
          {
            id,
            appCode: nav.activeAppCode,
            menuCode: nav.activeMenuCode,
            viewType: nav.viewType,
            recordId: nav.recordId,
            label,
            appColor: meta.appColor,
            appIcon: meta.appIcon,
            category: meta.category,
          },
        ],
        activeTabId: id,
      })
      return
    }

    // Update the active tab in place. App color / icon / category
    // are sticky — we only overwrite when we have fresh values, so a
    // transient unloaded-apps state doesn't blank them.
    set({
      tabs: tabs.map((t) =>
        t.id === activeTabId
          ? {
              ...t,
              appCode: nav.activeAppCode,
              menuCode: nav.activeMenuCode,
              viewType: nav.viewType,
              recordId: nav.recordId,
              label,
              appColor: meta.appColor ?? t.appColor,
              appIcon: meta.appIcon ?? t.appIcon,
              category: meta.category ?? t.category,
            }
          : t,
      ),
    })
  },
}))
