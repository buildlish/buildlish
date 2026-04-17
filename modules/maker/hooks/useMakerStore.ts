import { create } from 'zustand'

// ── Types ──

export interface MakerModelDef {
  id?: string
  name: string
  tableName: string
  className: string
  description: string
  schema: Record<string, any>
  options: {
    timestamps: boolean
    softDelete: boolean
    audit: boolean
    multiTenant: boolean
    acl: boolean
    cache: boolean
  }
  workflow: any | null
  relations: Record<string, any> | null
  status: 'draft' | 'active' | 'inactive' | 'error'
  appId: string | null
  sequence: number
}

export interface MakerFieldDef {
  id?: string
  tableName: string
  fieldName: string
  label: string
  fieldType: string
  definition: Record<string, any>
  relationTable?: string
  status: 'active' | 'inactive' | 'pending_delete'
}

export type MakerTab =
  | 'models'
  | 'model-editor'
  | 'form-designer'
  | 'list-designer'
  | 'workflow'
  | 'menus'
  | 'automations'
  | 'dashboard'
  | 'fields'
  | 'components'

export interface HistoryEntry {
  type: 'model' | 'field' | 'view' | 'menu' | 'workflow' | 'automation'
  data: any
  description: string
}

// ── Store ──

interface MakerState {
  // Navigation
  activeTab: MakerTab
  setActiveTab: (tab: MakerTab) => void

  // Model list
  models: any[]
  modelsLoading: boolean
  setModels: (models: any[]) => void
  setModelsLoading: (loading: boolean) => void

  // Current model being edited
  currentModel: MakerModelDef | null
  setCurrentModel: (model: MakerModelDef | null) => void

  // Current target model for designers (could be existing model or maker model)
  targetModel: string | null  // table name
  setTargetModel: (model: string | null) => void

  // Available models (all models from registry for reference)
  registeredModels: Array<{ tableName: string; className: string; schema: Record<string, any> }>
  setRegisteredModels: (models: Array<{ tableName: string; className: string; schema: Record<string, any> }>) => void

  // Undo/Redo
  undoStack: HistoryEntry[]
  redoStack: HistoryEntry[]
  pushUndo: (entry: HistoryEntry) => void
  undo: () => HistoryEntry | null
  redo: () => HistoryEntry | null

  // Dirty state
  isDirty: boolean
  setDirty: (dirty: boolean) => void

  // Reset
  reset: () => void
}

const defaultModel: MakerModelDef = {
  name: '',
  tableName: 'mkr_',
  className: 'Mkr',
  description: '',
  schema: {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
  },
  options: {
    timestamps: true,
    softDelete: true,
    audit: false,
    multiTenant: false,
    acl: true,
    cache: false,
  },
  workflow: null,
  relations: null,
  status: 'draft',
  appId: null,
  sequence: 10,
}

export const useMakerStore = create<MakerState>((set, get) => ({
  // Navigation
  activeTab: 'models',
  setActiveTab: (tab) => set({ activeTab: tab }),

  // Model list
  models: [],
  modelsLoading: false,
  setModels: (models) => set({ models }),
  setModelsLoading: (modelsLoading) => set({ modelsLoading }),

  // Current model
  currentModel: null,
  setCurrentModel: (model) => set({ currentModel: model, isDirty: false }),

  // Target model
  targetModel: null,
  setTargetModel: (targetModel) => set({ targetModel }),

  // Registered models
  registeredModels: [],
  setRegisteredModels: (registeredModels) => set({ registeredModels }),

  // Undo/Redo
  undoStack: [],
  redoStack: [],
  pushUndo: (entry) => {
    const { undoStack } = get()
    set({ undoStack: [...undoStack.slice(-49), entry], redoStack: [] })
  },
  undo: () => {
    const { undoStack, redoStack } = get()
    if (undoStack.length === 0) return null
    const entry = undoStack[undoStack.length - 1]
    set({
      undoStack: undoStack.slice(0, -1),
      redoStack: [...redoStack, entry],
    })
    return entry
  },
  redo: () => {
    const { undoStack, redoStack } = get()
    if (redoStack.length === 0) return null
    const entry = redoStack[redoStack.length - 1]
    set({
      redoStack: redoStack.slice(0, -1),
      undoStack: [...undoStack, entry],
    })
    return entry
  },

  // Dirty
  isDirty: false,
  setDirty: (isDirty) => set({ isDirty }),

  // Reset
  reset: () => set({
    activeTab: 'models',
    currentModel: null,
    targetModel: null,
    isDirty: false,
    undoStack: [],
    redoStack: [],
  }),
}))

export const createNewModel = (): MakerModelDef => ({ ...defaultModel, schema: { ...defaultModel.schema } , options: { ...defaultModel.options } })
