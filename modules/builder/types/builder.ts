import { Package, Database, LayoutGrid, Workflow, ClipboardList } from 'lucide-react'

export interface PageProps {
  token: string
  user: any
}

export interface Conversation {
  id: string
  title: string
  status: string
  messageCount: number
  createdAt: string
  agentContext?: {
    projectCode?: string
    models?: Array<{ className: string }>
  }
}

export interface ContextItem {
  type: 'model' | 'module' | 'app'
  name: string
  data: any
}

export interface Message {
  id?: string
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  artifacts?: Array<{ type: string; name: string; filePath: string; content?: string; language?: string; artifactType?: string }>
  attachedContext?: ContextItem[]
  createdAt?: string
}

export interface Provider {
  id: string
  name: string
  provider: string
  model: string
  isDefault: boolean
}

export interface Artifact {
  type: string
  name: string
  filePath: string
  content: string
  language: string
}

export interface MetadataModel {
  tableName: string
  className: string
  fields: Array<{ name: string; type: string; required: boolean; reference?: { table: string }; enum?: string[] }>
}

export interface MetadataModule {
  code: string
  name: string
  description?: string
  category?: string
  icon?: string
  color?: string
}

export interface MetadataApp {
  id: string
  name: string
  code: string
  icon?: string
  color?: string
}

export const SUGGESTIONS = [
  {
    icon: Package,
    title: 'Build a module',
    description: 'Generate a complete ERP module from scratch',
    prompt: 'Build me a module for',
    gradient: 'from-violet-500/20 to-purple-500/20',
    iconColor: 'text-violet-400',
  },
  {
    icon: Database,
    title: 'Add a model',
    description: 'Create a new data model with fields',
    prompt: 'Add a new model called',
    gradient: 'from-blue-500/20 to-cyan-500/20',
    iconColor: 'text-blue-400',
  },
  {
    icon: LayoutGrid,
    title: 'Design views',
    description: 'Generate list, form, or dashboard views',
    prompt: 'Create views for',
    gradient: 'from-emerald-500/20 to-teal-500/20',
    iconColor: 'text-emerald-400',
  },
  {
    icon: Workflow,
    title: 'Add workflow',
    description: 'Set up state machines and transitions',
    prompt: 'Add a workflow with states',
    gradient: 'from-amber-500/20 to-orange-500/20',
    iconColor: 'text-amber-400',
  },
  {
    icon: ClipboardList,
    title: 'Plan first',
    description: 'Create a phased roadmap with ERD & workflow diagrams',
    prompt: 'Plan a module for',
    gradient: 'from-rose-500/20 to-pink-500/20',
    iconColor: 'text-rose-400',
  },
]
