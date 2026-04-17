import {
  SaveIcon, EyeIcon, EyeOffIcon, Undo2Icon, Redo2Icon,
  ZoomInIcon, ZoomOutIcon, GridIcon, Trash2Icon, CopyIcon,
  LockIcon, UnlockIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useDesignerStore } from './hooks/useDesignerStore'
import { useTranslation } from '@/lib/i18n'

interface DesignerToolbarProps {
  onSave?: () => void
  onPreview?: () => void
}

export function DesignerToolbar({ onSave, onPreview }: DesignerToolbarProps) {
  const {
    template, isDirty, zoom, showGrid, previewMode,
    undoStack, redoStack, selectedIds,
    setZoom, toggleGrid, setPreviewMode, undo, redo,
    removeElement, duplicateElement, updateElement,
    getSelectedElements,
  } = useDesignerStore()

  const { t } = useTranslation()
  const selected = getSelectedElements()
  const hasSelection = selected.length > 0

  return (
    <div className="flex items-center gap-1 px-3 py-1.5 border-b bg-background">
      {/* Save */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" onClick={onSave} disabled={!isDirty}>
            <SaveIcon className="w-4 h-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('base.designer.save')}</TooltipContent>
      </Tooltip>

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Undo / Redo */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" onClick={undo} disabled={undoStack.length === 0}>
            <Undo2Icon className="w-4 h-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('base.designer.undo')}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" onClick={redo} disabled={redoStack.length === 0}>
            <Redo2Icon className="w-4 h-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('base.designer.redo')}</TooltipContent>
      </Tooltip>

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Selection actions */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" onClick={() => selectedIds.forEach(id => duplicateElement(id))} disabled={!hasSelection}>
            <CopyIcon className="w-4 h-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('base.designer.duplicate')}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" onClick={() => selectedIds.forEach(id => removeElement(id))} disabled={!hasSelection}>
            <Trash2Icon className="w-4 h-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('base.designer.delete')}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" disabled={!hasSelection} onClick={() => {
            selected.forEach(el => updateElement(el.id, { locked: !el.locked }))
          }}>
            {selected.some(el => el.locked)
              ? <UnlockIcon className="w-4 h-4" />
              : <LockIcon className="w-4 h-4" />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{selected.some(el => el.locked) ? t('base.designer.unlock') : t('base.designer.lock')}</TooltipContent>
      </Tooltip>

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Zoom */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" onClick={() => setZoom(zoom - 0.1)}>
            <ZoomOutIcon className="w-4 h-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('base.designer.zoom_out')}</TooltipContent>
      </Tooltip>
      <span className="text-xs text-muted-foreground w-10 text-center">{Math.round(zoom * 100)}%</span>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" onClick={() => setZoom(zoom + 0.1)}>
            <ZoomInIcon className="w-4 h-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('base.designer.zoom_in')}</TooltipContent>
      </Tooltip>

      {/* Grid toggle */}
      <Toggle size="sm" pressed={showGrid} onPressedChange={toggleGrid} aria-label="Toggle grid">
        <GridIcon className="w-4 h-4" />
      </Toggle>

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Paper settings */}
      <Select
        value={template.paperSize}
        onValueChange={(v) => useDesignerStore.getState().setTemplate({ ...template, paperSize: v })}
      >
        <SelectTrigger className="h-7 w-20 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a4">A4</SelectItem>
          <SelectItem value="a3">A3</SelectItem>
          <SelectItem value="a5">A5</SelectItem>
          <SelectItem value="letter">Letter</SelectItem>
          <SelectItem value="legal">Legal</SelectItem>
          <SelectItem value="b5">B5</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={template.orientation}
        onValueChange={(v: 'portrait' | 'landscape') => useDesignerStore.getState().setTemplate({ ...template, orientation: v })}
      >
        <SelectTrigger className="h-7 w-24 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="portrait">{t('base.designer.portrait')}</SelectItem>
          <SelectItem value="landscape">{t('base.designer.landscape')}</SelectItem>
        </SelectContent>
      </Select>

      <div className="flex-1" />

      {/* Preview toggle */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant={previewMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setPreviewMode(!previewMode)
              onPreview?.()
            }}
          >
            {previewMode ? <EyeOffIcon className="w-4 h-4 mr-1" /> : <EyeIcon className="w-4 h-4 mr-1" />}
            {previewMode ? t('base.designer.edit') : t('base.designer.preview')}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('base.designer.toggle_preview')}</TooltipContent>
      </Tooltip>
    </div>
  )
}
