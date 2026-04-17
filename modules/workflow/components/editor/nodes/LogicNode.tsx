import React, { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import {
  GitBranch, ToggleLeft, Filter, Repeat, Merge, Timer, OctagonX,
} from 'lucide-react'

const ICONS: Record<string, any> = {
  if: GitBranch,
  switch: ToggleLeft,
  filter: Filter,
  loop: Repeat,
  merge: Merge,
  wait: Timer,
  stop_error: OctagonX,
}

const BRANCHING_NODES = new Set(['if', 'switch'])

function LogicNodeComponent({ data, selected }: NodeProps) {
  const Icon = ICONS[data.nodeType as string] || GitBranch
  const isBranching = BRANCHING_NODES.has(data.nodeType as string)

  return (
    <div className={`
      px-4 py-3 rounded-xl border-2 min-w-[180px] shadow-lg
      bg-amber-950/80 backdrop-blur-sm
      ${selected ? 'border-amber-400 shadow-amber-500/20' : 'border-amber-500/30'}
      transition-all duration-150
    `}>
      {/* Input handle */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-amber-400 !border-2 !border-amber-600"
      />

      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center">
          <Icon size={16} className="text-amber-300" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-amber-200 truncate">{data.label as string}</div>
          <div className="text-[10px] text-amber-400/70 truncate">{(data.nodeType as string || '').replace(/_/g, ' ')}</div>
        </div>
      </div>

      {/* Output handles */}
      {isBranching ? (
        <>
          <Handle
            type="source"
            position={Position.Bottom}
            id="true"
            style={{ left: '30%' }}
            className="!w-3 !h-3 !bg-emerald-400 !border-2 !border-emerald-600"
          />
          <Handle
            type="source"
            position={Position.Bottom}
            id="false"
            style={{ left: '70%' }}
            className="!w-3 !h-3 !bg-red-400 !border-2 !border-red-600"
          />
          <div className="flex justify-between mt-1.5 px-1">
            <span className="text-[9px] text-emerald-400">True</span>
            <span className="text-[9px] text-red-400">False</span>
          </div>
        </>
      ) : (
        <Handle
          type="source"
          position={Position.Bottom}
          className="!w-3 !h-3 !bg-amber-400 !border-2 !border-amber-600"
        />
      )}
    </div>
  )
}

export const LogicNode = memo(LogicNodeComponent)
