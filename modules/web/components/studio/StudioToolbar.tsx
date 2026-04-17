import React from 'react'
import { useStudioStore, type StudioTool } from '@/stores/studio'
import { useToken } from '@/core/AppContext'
import {
  MousePointer2, PlusCircle, Layout, Paintbrush, Puzzle,
  Save, X, Undo2, Table2,
} from 'lucide-react'
import { toast } from 'sonner'

const TOOLS: Array<{ id: StudioTool; icon: any; label: string }> = [
  { id: 'select', icon: MousePointer2, label: 'Select' },
  { id: 'add_field', icon: PlusCircle, label: 'Add Field' },
  { id: 'add_widget', icon: Puzzle, label: 'Add Widget' },
  { id: 'layout', icon: Layout, label: 'Layout' },
  { id: 'style', icon: Paintbrush, label: 'Style' },
]

export function StudioToolbar() {
  const token = useToken() || ''
  const activeTool = useStudioStore(s => s.activeTool)
  const setActiveTool = useStudioStore(s => s.setActiveTool)
  const toggle = useStudioStore(s => s.toggle)
  const pendingChanges = useStudioStore(s => s.pendingChanges)
  const isDirty = pendingChanges.length > 0
  const clearChanges = useStudioStore(s => s.clearChanges)
  const undoLastChange = useStudioStore(s => s.undoLastChange)
  const currentModel = useStudioStore(s => s.currentModel)
  const currentViewId = useStudioStore(s => s.currentViewId)
  const currentViewType = useStudioStore(s => s.currentViewType)

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

  const handleSave = async () => {
    if (pendingChanges.length === 0) {
      toast.info('No changes to save')
      return
    }

    try {
      const viewChanges = pendingChanges.filter(c => c.type === 'view')
      const fieldChanges = pendingChanges.filter(c => c.type === 'field')
      const automationChanges = pendingChanges.filter(c => c.type === 'automation')

      const promises: Promise<any>[] = []

      if (viewChanges.length > 0 && currentViewId) {
        promises.push(fetch(`/api/maker/views/${currentViewId}/customize`, {
          method: 'POST', headers,
          body: JSON.stringify({ operations: viewChanges.map(c => c.operation) }),
        }))
      }

      for (const fc of fieldChanges) {
        promises.push(fetch('/api/maker/fields', { method: 'POST', headers, body: JSON.stringify(fc.operation) }))
      }

      for (const ac of automationChanges) {
        promises.push(fetch('/api/maker/automations', { method: 'POST', headers, body: JSON.stringify(ac.operation) }))
      }

      await Promise.all(promises)

      clearChanges()
      toast.success(`Saved ${pendingChanges.length} change(s)`)

      // Invalidate view cache so changes take effect
      await fetch('/api/maker/invalidate-cache', { method: 'POST', headers }).catch(() => {})
    } catch (err: any) {
      toast.error(`Save failed: ${err.message}`)
    }
  }

  const handleUndo = () => {
    undoLastChange()
    toast.info('Change undone')
  }

  return (
    <div
      data-studio-ui
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-1 px-2 py-1.5 rounded-xl bg-gray-900/95 backdrop-blur-md border border-violet-500/30 shadow-2xl shadow-violet-500/10"
    >
      {/* Studio label */}
      <div className="flex items-center gap-1.5 px-2 mr-1">
        <div className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
        <span className="text-xs font-semibold text-violet-300">Studio</span>
      </div>

      <div className="w-px h-5 bg-white/10" />

      {/* Tool buttons */}
      {TOOLS.map(tool => {
        const Icon = tool.icon
        const isActive = activeTool === tool.id
        return (
          <button
            key={tool.id}
            onClick={() => setActiveTool(tool.id)}
            className={`
              flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs transition-all
              ${isActive
                ? 'bg-violet-600 text-white'
                : 'text-gray-400 hover:text-white hover:bg-white/10'
              }
            `}
            title={tool.label}
          >
            <Icon size={14} />
            <span className="hidden sm:inline">{tool.label}</span>
          </button>
        )
      })}

      <div className="w-px h-5 bg-white/10" />

      {/* Context info */}
      {currentModel && (
        <div className="flex items-center gap-1 px-1">
          <Table2 size={11} className="text-gray-600" />
          <span className="text-[10px] text-gray-500">{currentModel}</span>
          {currentViewType && (
            <span className="text-[10px] text-gray-600">/ {currentViewType}</span>
          )}
        </div>
      )}

      <div className="w-px h-5 bg-white/10" />

      {/* Undo */}
      <button
        onClick={handleUndo}
        disabled={!isDirty}
        className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-colors"
        title="Undo last change"
      >
        <Undo2 size={13} />
      </button>

      {/* Save */}
      <button
        onClick={handleSave}
        disabled={!isDirty}
        className={`
          flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs transition-all
          ${isDirty
            ? 'bg-emerald-600 text-white hover:bg-emerald-500'
            : 'text-gray-600 bg-white/5'
          }
        `}
      >
        <Save size={13} />
        Save{isDirty ? ` (${pendingChanges.length})` : ''}
      </button>

      {/* Close Studio */}
      <button
        onClick={toggle}
        className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
        title="Exit Studio"
      >
        <X size={14} />
      </button>
    </div>
  )
}
