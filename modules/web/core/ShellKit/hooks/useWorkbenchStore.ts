import { create } from 'zustand'

/**
 * useWorkbenchStore — the single source of truth driving every primitive
 * in the Shell Kit.
 *
 * The three columns + the workbench header all derive from this store:
 *
 *   activeRailId       → IconRail highlight + ContextSidebar source-of-truth
 *                        (which rail's sections render)
 *   activeSidebarId    → ContextSidebar highlight + Workbench title source
 *   activeTabId        → WorkbenchHeader view-tab highlight
 *   viewToolbarState   → per-view ephemeral toolbar state (group/filter/etc.)
 *
 * Why one store instead of three: the columns must stay coherent. The
 * IconRail changing the active rail must reset the sidebar selection;
 * the sidebar changing the selected node must reset the active tab to
 * the new node's default view. Keeping these atomic prevents the
 * "flicker between two valid combinations" bug that triple-column UIs
 * are prone to.
 *
 * Shells that need extra context (a current Space, a current Doc, a
 * spreadsheet cursor) should add their own stores rather than bloating
 * this one — composition over central state.
 */

export interface ViewToolbarState {
  /** Active group field (List view: group-by-status, etc.). */
  groupBy?: string | null
  /** Active filter set — opaque blob shells/views interpret as they wish. */
  filters?: any[]
  /** Active column set when the view is column-driven (list / table). */
  columns?: string[]
  /** Free-form per-view bag — keep small. */
  [key: string]: any
}

export interface WorkbenchState {
  /** Currently-selected rail item id (e.g. 'home', 'planner', 'ai'). */
  activeRailId: string | null
  /** Currently-selected sidebar entry id (e.g. 'space.team.project.1'). */
  activeSidebarId: string | null
  /** Currently-selected workbench view-type tab id (e.g. 'list', 'board'). */
  activeTabId: string | null
  /** Per-view ephemeral toolbar state. */
  viewToolbar: ViewToolbarState

  /** Setters — atomic so consumers can't half-apply. */
  setRail: (id: string | null) => void
  setSidebar: (id: string | null) => void
  setTab: (id: string | null) => void
  patchToolbar: (patch: Partial<ViewToolbarState>) => void
  resetToolbar: () => void

  /** Bulk navigation — change all three columns atomically. Use this
   *  when responding to a deep link or a "navigate to record" event so
   *  consumers re-render once instead of three times. */
  navigate: (next: {
    rail?: string | null
    sidebar?: string | null
    tab?: string | null
    toolbar?: ViewToolbarState
  }) => void
}

export const useWorkbenchStore = create<WorkbenchState>((set) => ({
  activeRailId: null,
  activeSidebarId: null,
  activeTabId: null,
  viewToolbar: {},

  setRail: (id) => set({ activeRailId: id, activeSidebarId: null, activeTabId: null, viewToolbar: {} }),
  setSidebar: (id) => set({ activeSidebarId: id, activeTabId: null, viewToolbar: {} }),
  setTab: (id) => set({ activeTabId: id }),

  patchToolbar: (patch) =>
    set((s) => ({ viewToolbar: { ...s.viewToolbar, ...patch } })),

  resetToolbar: () => set({ viewToolbar: {} }),

  navigate: (next) =>
    set((s) => ({
      activeRailId:    next.rail    !== undefined ? next.rail    : s.activeRailId,
      activeSidebarId: next.sidebar !== undefined ? next.sidebar : s.activeSidebarId,
      activeTabId:     next.tab     !== undefined ? next.tab     : s.activeTabId,
      viewToolbar:     next.toolbar !== undefined ? next.toolbar : s.viewToolbar,
    })),
}))
