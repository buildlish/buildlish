import React, { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import {
  Play, Clock, Webhook, Database, Bot,
} from 'lucide-react'

const ICONS: Record<string, any> = {
  manual_trigger: Play,
  schedule_trigger: Clock,
  webhook_trigger: Webhook,
  model_event_trigger: Database,
  mcp_tool_trigger: Bot,
}

function TriggerNodeComponent({ data, selected }: NodeProps) {
  const Icon = ICONS[data.nodeType as string] || Play

  return (
    <div className={`
      px-4 py-3 rounded-xl border-2 min-w-[180px] shadow-lg
      bg-violet-950/80 backdrop-blur-sm
      ${selected ? 'border-violet-400 shadow-violet-500/20' : 'border-violet-500/30'}
      transition-all duration-150
    `}>
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-violet-500/20 border border-violet-500/30 flex items-center justify-center">
          <Icon size={16} className="text-violet-300" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-violet-200 truncate">{data.label as string}</div>
          <div className="text-[10px] text-violet-400/70 truncate">{(data.nodeType as string || '').replace(/_/g, ' ')}</div>
        </div>
      </div>

      {/* Output handle only (triggers have no input) */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-violet-400 !border-2 !border-violet-600"
      />
    </div>
  )
}

export const TriggerNode = memo(TriggerNodeComponent)
