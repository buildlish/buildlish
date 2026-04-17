import React, { useState } from 'react'
import {
  Play, Clock, Webhook, Database, Bot,
  GitBranch, ToggleLeft, Filter, Repeat, Merge, Timer, OctagonX,
  Globe, Code2, Mail, ListTodo, Workflow as WorkflowIcon,
  PenLine, BarChart3, ArrowUpDown, CopyMinus,
  Search, X, ChevronDown, ChevronRight, GripVertical,
} from 'lucide-react'

const NODE_TYPES = [
  {
    category: 'Triggers',
    color: 'violet',
    nodes: [
      { type: 'manual_trigger', name: 'Manual Trigger', icon: Play, description: 'Start manually or via API' },
      { type: 'schedule_trigger', name: 'Schedule', icon: Clock, description: 'Run on a cron schedule' },
      { type: 'webhook_trigger', name: 'Webhook', icon: Webhook, description: 'Receive HTTP requests' },
      { type: 'model_event_trigger', name: 'Model Event', icon: Database, description: 'On record create/update/delete' },
      { type: 'mcp_tool_trigger', name: 'MCP Tool', icon: Bot, description: 'Triggered by AI agents via MCP' },
    ],
  },
  {
    category: 'Logic',
    color: 'amber',
    nodes: [
      { type: 'if', name: 'If', icon: GitBranch, description: 'Conditional branching (true/false)' },
      { type: 'switch', name: 'Switch', icon: ToggleLeft, description: 'Multi-branch routing' },
      { type: 'filter', name: 'Filter', icon: Filter, description: 'Keep or remove items' },
      { type: 'loop', name: 'Loop', icon: Repeat, description: 'Process items in batches' },
      { type: 'merge', name: 'Merge', icon: Merge, description: 'Combine multiple branches' },
      { type: 'wait', name: 'Wait', icon: Timer, description: 'Pause execution' },
      { type: 'stop_error', name: 'Stop & Error', icon: OctagonX, description: 'Halt with error' },
    ],
  },
  {
    category: 'Actions',
    color: 'blue',
    nodes: [
      { type: 'http_request', name: 'HTTP Request', icon: Globe, description: 'Call any REST API' },
      { type: 'code', name: 'Code', icon: Code2, description: 'Run custom JavaScript' },
      { type: 'model_crud', name: 'Model CRUD', icon: Database, description: 'Create/read/update/delete records' },
      { type: 'send_email', name: 'Send Email', icon: Mail, description: 'Send an email' },
      { type: 'queue_job', name: 'Queue Job', icon: ListTodo, description: 'Submit async job' },
      { type: 'call_workflow', name: 'Call Workflow', icon: WorkflowIcon, description: 'Run a sub-workflow' },
      { type: 'ai_agent', name: 'AI Agent', icon: Bot, description: 'Run AI agent with prompt' },
    ],
  },
  {
    category: 'Data',
    color: 'emerald',
    nodes: [
      { type: 'set_fields', name: 'Set Fields', icon: PenLine, description: 'Add or modify fields' },
      { type: 'aggregate', name: 'Aggregate', icon: BarChart3, description: 'Sum, count, average, min, max' },
      { type: 'sort', name: 'Sort', icon: ArrowUpDown, description: 'Sort items by field' },
      { type: 'remove_duplicates', name: 'Remove Duplicates', icon: CopyMinus, description: 'Deduplicate items' },
    ],
  },
]

const CATEGORY_COLORS: Record<string, string> = {
  violet: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  blue: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
}

interface NodePaletteProps {
  onClose: () => void
}

export function NodePalette({ onClose }: NodePaletteProps) {
  const [search, setSearch] = useState('')
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['Triggers', 'Logic', 'Actions', 'Data']))

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev)
      if (next.has(cat)) next.delete(cat); else next.add(cat)
      return next
    })
  }

  const filteredCategories = NODE_TYPES.map(cat => ({
    ...cat,
    nodes: cat.nodes.filter(n =>
      !search || n.name.toLowerCase().includes(search.toLowerCase()) ||
      n.description.toLowerCase().includes(search.toLowerCase()) ||
      n.type.includes(search.toLowerCase())
    ),
  })).filter(cat => cat.nodes.length > 0)

  const onDragStart = (event: React.DragEvent, type: string, name: string) => {
    event.dataTransfer.setData('application/workflow-node-type', type)
    event.dataTransfer.setData('application/workflow-node-name', name)
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <div className="w-64 border-r border-white/10 bg-gray-900/95 backdrop-blur-sm flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-white/10">
        <span className="text-sm font-semibold text-white">Nodes</span>
        <button onClick={onClose} className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-colors">
          <X size={14} />
        </button>
      </div>

      {/* Search */}
      <div className="p-2 border-b border-white/5">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            placeholder="Search nodes..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-violet-500/50"
          />
        </div>
      </div>

      {/* Node list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredCategories.map(cat => (
          <div key={cat.category}>
            <button
              onClick={() => toggleCategory(cat.category)}
              className="flex items-center gap-1.5 w-full px-2 py-1.5 text-xs font-medium text-gray-400 hover:text-white rounded transition-colors"
            >
              {expandedCategories.has(cat.category) ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              <span className={`w-2 h-2 rounded-full ${cat.color === 'violet' ? 'bg-violet-400' : cat.color === 'amber' ? 'bg-amber-400' : cat.color === 'blue' ? 'bg-blue-400' : 'bg-emerald-400'}`} />
              {cat.category}
              <span className="ml-auto text-gray-600">{cat.nodes.length}</span>
            </button>

            {expandedCategories.has(cat.category) && (
              <div className="space-y-0.5 ml-2">
                {cat.nodes.map(node => {
                  const Icon = node.icon
                  return (
                    <div
                      key={node.type}
                      draggable
                      onDragStart={(e) => onDragStart(e, node.type, node.name)}
                      className={`
                        flex items-center gap-2 px-2 py-2 rounded-lg cursor-grab active:cursor-grabbing
                        hover:bg-white/5 border border-transparent hover:border-white/10
                        transition-all duration-150 group
                      `}
                    >
                      <div className={`w-7 h-7 rounded-md border flex items-center justify-center flex-shrink-0 ${CATEGORY_COLORS[cat.color]}`}>
                        <Icon size={13} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-gray-200 truncate">{node.name}</div>
                        <div className="text-[10px] text-gray-500 truncate">{node.description}</div>
                      </div>
                      <GripVertical size={12} className="text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
