import { create } from 'zustand'

// ── Simplified visual types for frontend (mirrors packages/core/src/reporting/visual-types.ts) ──

export interface ElementStyle {
  fontFamily?: string
  fontSize?: number
  fontWeight?: 'normal' | 'bold'
  fontStyle?: 'normal' | 'italic'
  color?: string
  backgroundColor?: string
  textAlign?: 'left' | 'center' | 'right'
  verticalAlign?: 'top' | 'middle' | 'bottom'
  borderWidth?: number
  borderColor?: string
  borderStyle?: 'solid' | 'dashed' | 'dotted'
  borderRadius?: number
  padding?: { top: number; right: number; bottom: number; left: number }
  opacity?: number
}

export interface DisplayRule {
  field: string
  operator: 'equals' | 'not_equals' | 'in' | 'not_in' | 'is_empty' | 'is_not_empty'
  value?: any
}

export interface DataTableColumn {
  field: string
  label: string
  width: number
  format?: 'string' | 'number' | 'currency' | 'percent'
  align?: 'left' | 'center' | 'right'
  style?: ElementStyle
  aggregate?: 'sum' | 'avg' | 'count' | 'min' | 'max'
}

export interface VisualElement {
  id: string
  type: string
  x: number
  y: number
  width: number
  height: number
  rotation?: number
  style?: ElementStyle
  displayRule?: DisplayRule
  locked?: boolean
  // Type-specific props
  [key: string]: any
}

export interface ZoneDefinition {
  height: number
  elements: VisualElement[]
}

export interface DataSource {
  key: string
  model: string
  domain?: any[]
  fields?: string[]
  orderBy?: Record<string, 'asc' | 'desc'>
  limit?: number
  joinField?: string
  joinTo?: string
}

export interface VisualTemplate {
  type: 'visual'
  paperSize: string
  orientation: 'portrait' | 'landscape'
  margins: { top: number; right: number; bottom: number; left: number }
  header: ZoneDefinition
  body: ZoneDefinition
  footer: ZoneDefinition
  dataSources: DataSource[]
  context: Record<string, string>
  currency?: { field: string }
  watermark?: { field: string; values: string[] }
  defaultFont: string
  defaultFontSize: number
  accentColor: string
  gridSize: number
  showGrid?: boolean
}

export type ZoneName = 'header' | 'body' | 'footer'

// ── Default template ──

export function createDefaultTemplate(): VisualTemplate {
  return {
    type: 'visual',
    paperSize: 'a4',
    orientation: 'portrait',
    margins: { top: 15, right: 15, bottom: 15, left: 15 },
    header: { height: 40, elements: [] },
    body: { height: 200, elements: [] },
    footer: { height: 20, elements: [] },
    dataSources: [],
    context: {},
    defaultFont: 'Helvetica',
    defaultFontSize: 10,
    accentColor: '#2563eb',
    gridSize: 2,
    showGrid: true,
  }
}

// ── Store ──

interface DesignerState {
  template: VisualTemplate
  isDirty: boolean

  // Selection
  selectedIds: string[]
  activeZone: ZoneName

  // Canvas
  zoom: number
  showGrid: boolean

  // Undo/Redo
  undoStack: VisualTemplate[]
  redoStack: VisualTemplate[]

  // Preview
  previewMode: boolean

  // Actions
  setTemplate: (template: VisualTemplate) => void
  setDirty: (dirty: boolean) => void

  // Element CRUD
  addElement: (zone: ZoneName, element: VisualElement) => void
  updateElement: (elementId: string, updates: Partial<VisualElement>) => void
  removeElement: (elementId: string) => void
  duplicateElement: (elementId: string) => void
  moveElement: (elementId: string, x: number, y: number) => void
  resizeElement: (elementId: string, width: number, height: number) => void

  // Selection
  selectElement: (id: string, multi?: boolean) => void
  clearSelection: () => void
  setActiveZone: (zone: ZoneName) => void

  // Canvas
  setZoom: (zoom: number) => void
  toggleGrid: () => void
  setPreviewMode: (on: boolean) => void

  // Zone
  updateZoneHeight: (zone: ZoneName, height: number) => void

  // Undo/Redo
  undo: () => void
  redo: () => void

  // Helpers
  getSelectedElements: () => VisualElement[]
  findElementZone: (elementId: string) => ZoneName | null
}

function pushUndo(state: DesignerState): Partial<DesignerState> {
  return {
    undoStack: [...state.undoStack.slice(-49), JSON.parse(JSON.stringify(state.template))],
    redoStack: [],
    isDirty: true,
  }
}

function findAndModifyElement(
  template: VisualTemplate,
  elementId: string,
  modifier: (el: VisualElement) => VisualElement
): VisualTemplate {
  const zones: ZoneName[] = ['header', 'body', 'footer']
  const newTemplate = { ...template }

  for (const zone of zones) {
    const idx = newTemplate[zone].elements.findIndex(e => e.id === elementId)
    if (idx !== -1) {
      const newElements = [...newTemplate[zone].elements]
      newElements[idx] = modifier({ ...newElements[idx]! })
      newTemplate[zone] = { ...newTemplate[zone], elements: newElements }
      break
    }
  }

  return newTemplate
}

export const useDesignerStore = create<DesignerState>((set, get) => ({
  template: createDefaultTemplate(),
  isDirty: false,
  selectedIds: [],
  activeZone: 'body',
  zoom: 1,
  showGrid: true,
  undoStack: [],
  redoStack: [],
  previewMode: false,

  setTemplate: (template) => set({ template, isDirty: false, undoStack: [], redoStack: [] }),
  setDirty: (dirty) => set({ isDirty: dirty }),

  addElement: (zone, element) => set((state) => {
    const newTemplate = { ...state.template }
    newTemplate[zone] = {
      ...newTemplate[zone],
      elements: [...newTemplate[zone].elements, element],
    }
    return {
      template: newTemplate,
      selectedIds: [element.id],
      activeZone: zone,
      ...pushUndo(state),
    }
  }),

  updateElement: (elementId, updates) => set((state) => ({
    template: findAndModifyElement(state.template, elementId, (el) => ({ ...el, ...updates })),
    ...pushUndo(state),
  })),

  removeElement: (elementId) => set((state) => {
    const zones: ZoneName[] = ['header', 'body', 'footer']
    const newTemplate = { ...state.template }
    for (const zone of zones) {
      const filtered = newTemplate[zone].elements.filter(e => e.id !== elementId)
      if (filtered.length !== newTemplate[zone].elements.length) {
        newTemplate[zone] = { ...newTemplate[zone], elements: filtered }
        break
      }
    }
    return {
      template: newTemplate,
      selectedIds: state.selectedIds.filter(id => id !== elementId),
      ...pushUndo(state),
    }
  }),

  duplicateElement: (elementId) => set((state) => {
    const zone = get().findElementZone(elementId)
    if (!zone) return state

    const el = state.template[zone].elements.find(e => e.id === elementId)
    if (!el) return state

    const newEl: VisualElement = {
      ...JSON.parse(JSON.stringify(el)),
      id: crypto.randomUUID(),
      x: el.x + 5,
      y: el.y + 5,
    }

    const newTemplate = { ...state.template }
    newTemplate[zone] = {
      ...newTemplate[zone],
      elements: [...newTemplate[zone].elements, newEl],
    }

    return {
      template: newTemplate,
      selectedIds: [newEl.id],
      ...pushUndo(state),
    }
  }),

  moveElement: (elementId, x, y) => set((state) => ({
    template: findAndModifyElement(state.template, elementId, (el) => ({
      ...el,
      x: Math.max(0, x),
      y: Math.max(0, y),
    })),
    isDirty: true,
  })),

  resizeElement: (elementId, width, height) => set((state) => ({
    template: findAndModifyElement(state.template, elementId, (el) => ({
      ...el,
      width: Math.max(5, width),
      height: Math.max(3, height),
    })),
    isDirty: true,
  })),

  selectElement: (id, multi) => set((state) => ({
    selectedIds: multi
      ? state.selectedIds.includes(id)
        ? state.selectedIds.filter(i => i !== id)
        : [...state.selectedIds, id]
      : [id],
  })),

  clearSelection: () => set({ selectedIds: [] }),
  setActiveZone: (zone) => set({ activeZone: zone }),
  setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(3, zoom)) }),
  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  setPreviewMode: (on) => set({ previewMode: on }),

  updateZoneHeight: (zone, height) => set((state) => {
    const newTemplate = { ...state.template }
    newTemplate[zone] = { ...newTemplate[zone], height: Math.max(10, height) }
    return { template: newTemplate, ...pushUndo(state) }
  }),

  undo: () => set((state) => {
    if (state.undoStack.length === 0) return state
    const prev = state.undoStack[state.undoStack.length - 1]
    return {
      template: prev,
      undoStack: state.undoStack.slice(0, -1),
      redoStack: [...state.redoStack, JSON.parse(JSON.stringify(state.template))],
      isDirty: true,
    }
  }),

  redo: () => set((state) => {
    if (state.redoStack.length === 0) return state
    const next = state.redoStack[state.redoStack.length - 1]
    return {
      template: next,
      redoStack: state.redoStack.slice(0, -1),
      undoStack: [...state.undoStack, JSON.parse(JSON.stringify(state.template))],
      isDirty: true,
    }
  }),

  getSelectedElements: () => {
    const state = get()
    const allElements = [
      ...state.template.header.elements,
      ...state.template.body.elements,
      ...state.template.footer.elements,
    ]
    return allElements.filter(e => state.selectedIds.includes(e.id))
  },

  findElementZone: (elementId) => {
    const { template } = get()
    if (template.header.elements.some(e => e.id === elementId)) return 'header'
    if (template.body.elements.some(e => e.id === elementId)) return 'body'
    if (template.footer.elements.some(e => e.id === elementId)) return 'footer'
    return null
  },
}))
