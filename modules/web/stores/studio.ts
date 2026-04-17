import { create } from 'zustand'

// ── Types ──────────────────────────────────────────────────────────────

export type StudioTool = 'select' | 'add_field' | 'add_widget' | 'layout' | 'style'

export type StudioElementType =
  | 'field' | 'group' | 'tab' | 'view' | 'component'
  | 'slot' | 'widget' | 'action' | 'layout' | 'element'

export type StudioChangeType = 'view' | 'field' | 'style' | 'automation'

export interface StudioChange {
  type: StudioChangeType
  target: string
  operation: Record<string, any>
}

export interface StudioSelection {
  elementId: string
  elementType: StudioElementType
  model?: string
  viewId?: string
  viewType?: string
  fieldName?: string
  slotKey?: string
  componentKey?: string
  rect?: DOMRect
  config?: Record<string, any>
}

export interface HoveredElement {
  id: string
  rect: DOMRect
}

// ── Store ──────────────────────────────────────────────────────────────

interface StudioState {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
  toggle: () => void

  activeTool: StudioTool
  setActiveTool: (tool: StudioTool) => void

  selection: StudioSelection | null
  setSelection: (selection: StudioSelection | null) => void

  hoveredElement: HoveredElement | null
  setHoveredElement: (el: HoveredElement | null) => void

  currentModel: string | null
  currentViewId: string | null
  currentViewType: string | null
  setContext: (model: string | null, viewId: string | null, viewType: string | null) => void

  pendingChanges: StudioChange[]
  addChange: (change: StudioChange) => void
  undoLastChange: () => void
  clearChanges: () => void
}

function syncGlobalFlag(enabled: boolean) {
  if (typeof window !== 'undefined') {
    (window as any).__STUDIO_ENABLED = enabled
  }
}

export const useStudioStore = create<StudioState>((set, get) => ({
  enabled: false,
  setEnabled: (enabled) => {
    syncGlobalFlag(enabled)
    set({ enabled, selection: null, hoveredElement: null })
  },
  toggle: () => {
    const next = !get().enabled
    syncGlobalFlag(next)
    set({ enabled: next, selection: null, hoveredElement: null })
  },

  activeTool: 'select',
  setActiveTool: (activeTool) => set({ activeTool }),

  selection: null,
  setSelection: (selection) => set({ selection }),

  hoveredElement: null,
  setHoveredElement: (el) => {
    const prev = get().hoveredElement
    // Skip no-op updates (same element, same position)
    if (!el && !prev) return
    if (el && prev && el.id === prev.id &&
      Math.abs(el.rect.top - prev.rect.top) < 1 &&
      Math.abs(el.rect.left - prev.rect.left) < 1 &&
      Math.abs(el.rect.width - prev.rect.width) < 1 &&
      Math.abs(el.rect.height - prev.rect.height) < 1
    ) return
    set({ hoveredElement: el })
  },

  currentModel: null,
  currentViewId: null,
  currentViewType: null,
  setContext: (currentModel, currentViewId, currentViewType) => {
    const s = get()
    if (s.currentModel === currentModel && s.currentViewId === currentViewId && s.currentViewType === currentViewType) return
    set({ currentModel, currentViewId, currentViewType })
  },

  pendingChanges: [],
  addChange: (change) => {
    const { pendingChanges } = get()
    set({ pendingChanges: [...pendingChanges, change] })
  },
  undoLastChange: () => {
    const { pendingChanges } = get()
    if (pendingChanges.length === 0) return
    set({ pendingChanges: pendingChanges.slice(0, -1) })
  },
  clearChanges: () => set({ pendingChanges: [] }),
}))

// Derived selectors (use instead of isDirty state)
export const selectIsDirty = (s: StudioState) => s.pendingChanges.length > 0
export const selectChangeCount = (s: StudioState) => s.pendingChanges.length
