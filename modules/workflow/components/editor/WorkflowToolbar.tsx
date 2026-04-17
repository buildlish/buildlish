import React from 'react'
import {
  Save, Play, Trash2, PanelLeftOpen, PanelLeftClose,
  CircleDot, CheckCircle2, AlertCircle, Clock,
} from 'lucide-react'

const STATUS_STYLES: Record<string, { icon: any; color: string; label: string }> = {
  draft: { icon: CircleDot, color: 'text-gray-400 bg-gray-500/10 border-gray-500/20', label: 'Draft' },
  active: { icon: CheckCircle2, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', label: 'Active' },
  inactive: { icon: Clock, color: 'text-amber-400 bg-amber-500/10 border-amber-500/20', label: 'Inactive' },
  error: { icon: AlertCircle, color: 'text-red-400 bg-red-500/10 border-red-500/20', label: 'Error' },
}

interface WorkflowToolbarProps {
  name: string
  status: string
  onSave: () => void
  onExecute: () => void
  onDelete: () => void
  onTogglePalette: () => void
  paletteOpen: boolean
}

export function WorkflowToolbar({
  name, status, onSave, onExecute, onDelete, onTogglePalette, paletteOpen,
}: WorkflowToolbarProps) {
  const statusInfo = STATUS_STYLES[status] || STATUS_STYLES.draft
  const StatusIcon = statusInfo.icon

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-900/90 backdrop-blur-md border border-white/10 shadow-xl">
      {/* Palette toggle */}
      <button
        onClick={onTogglePalette}
        className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
        title={paletteOpen ? 'Hide palette' : 'Show palette'}
      >
        {paletteOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
      </button>

      <div className="w-px h-5 bg-white/10" />

      {/* Workflow name */}
      <span className="text-sm font-medium text-white truncate max-w-[200px]">{name}</span>

      {/* Status badge */}
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${statusInfo.color}`}>
        <StatusIcon size={10} />
        {statusInfo.label}
      </span>

      <div className="w-px h-5 bg-white/10" />

      {/* Actions */}
      <button
        onClick={onSave}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white transition-colors"
      >
        <Save size={13} />
        Save
      </button>

      <button
        onClick={onExecute}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs text-white transition-colors"
      >
        <Play size={13} />
        Execute
      </button>

      <button
        onClick={onDelete}
        className="p-1.5 rounded-lg hover:bg-red-500/20 text-gray-400 hover:text-red-400 transition-colors"
        title="Delete selected"
      >
        <Trash2 size={14} />
      </button>
    </div>
  )
}
