import React, { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import {
  PenLine, BarChart3, ArrowUpDown, CopyMinus,
} from 'lucide-react'

const ICONS: Record<string, any> = {
  set_fields: PenLine,
  aggregate: BarChart3,
  sort: ArrowUpDown,
  remove_duplicates: CopyMinus,
}

function DataNodeComponent({ data, selected }: NodeProps) {
  const Icon = ICONS[data.nodeType as string] || PenLine

  return (
    <div className={`
      px-4 py-3 rounded-xl border-2 min-w-[180px] shadow-lg
      bg-emerald-950/80 backdrop-blur-sm
      ${selected ? 'border-emerald-400 shadow-emerald-500/20' : 'border-emerald-500/30'}
      transition-all duration-150
    `}>
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-emerald-400 !border-2 !border-emerald-600"
      />

      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
          <Icon size={16} className="text-emerald-300" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-emerald-200 truncate">{data.label as string}</div>
          <div className="text-[10px] text-emerald-400/70 truncate">{(data.nodeType as string || '').replace(/_/g, ' ')}</div>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-emerald-400 !border-2 !border-emerald-600"
      />
    </div>
  )
}

export const DataNode = memo(DataNodeComponent)
