import React from 'react'
import { Undo2, Redo2, Save, Eye, EyeOff, Rocket, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { useMakerStore } from '../../hooks/useMakerStore'

interface MakerToolbarProps {
  title?: string
  onSave?: () => void
  onPreview?: () => void
  onDeploy?: () => void
  saving?: boolean
  previewActive?: boolean
  onBack?: () => void
}

export function MakerToolbar({ title, onSave, onPreview, onDeploy, saving, previewActive, onBack }: MakerToolbarProps) {
  const isDirty = useMakerStore((s) => s.isDirty)
  const undoStack = useMakerStore((s) => s.undoStack)
  const redoStack = useMakerStore((s) => s.redoStack)
  const undo = useMakerStore((s) => s.undo)
  const redo = useMakerStore((s) => s.redo)

  return (
    <div className="h-11 border-b px-3 flex items-center justify-between bg-background shrink-0">
      <div className="flex items-center gap-2">
        {onBack && (
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        {title && <h3 className="font-semibold text-sm truncate max-w-[300px]">{title}</h3>}
        {isDirty && (
          <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-amber-600 border-amber-300">
            Modified
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          disabled={undoStack.length === 0}
          onClick={() => undo()}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          disabled={redoStack.length === 0}
          onClick={() => redo()}
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </Button>

        <Separator orientation="vertical" className="mx-1 h-5" />

        {onPreview && (
          <Button
            variant={previewActive ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={onPreview}
          >
            {previewActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {previewActive ? 'Edit' : 'Preview'}
          </Button>
        )}
        {onDeploy && (
          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={onDeploy}>
            <Rocket className="h-3.5 w-3.5" />
            Activate
          </Button>
        )}
        {onSave && (
          <>
            <Separator orientation="vertical" className="mx-1 h-5" />
            <Button size="sm" className="h-7 text-xs gap-1" onClick={onSave} disabled={saving || !isDirty}>
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
