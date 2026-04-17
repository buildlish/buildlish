import React, { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import {
  Globe, Code2, Database, Mail, ListTodo, Workflow, Bot,
} from 'lucide-react'

const ICONS: Record<string, any> = {
  http_request: Globe,
  code: Code2,
  model_crud: Database,
  send_email: Mail,
  queue_job: ListTodo,
  call_workflow: Workflow,
  ai_agent: Bot,
}

function ActionNodeComponent({ data, selected }: NodeProps) {
  const Icon = ICONS[data.nodeType as string] || Globe

  return (
    <div className={`
      px-4 py-3 rounded-xl border-2 min-w-[180px] shadow-lg
      bg-blue-950/80 backdrop-blur-sm
      ${selected ? 'border-blue-400 shadow-blue-500/20' : 'border-blue-500/30'}
      transition-all duration-150
    `}>
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-blue-400 !border-2 !border-blue-600"
      />

      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center">
          <Icon size={16} className="text-blue-300" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-blue-200 truncate">{data.label as string}</div>
          <div className="text-[10px] text-blue-400/70 truncate">{(data.nodeType as string || '').replace(/_/g, ' ')}</div>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-blue-400 !border-2 !border-blue-600"
      />
    </div>
  )
}

export const ActionNode = memo(ActionNodeComponent)
