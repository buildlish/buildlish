import { useCallback, useEffect } from 'react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useDesignerStore, type VisualTemplate } from './hooks/useDesignerStore'
import { DesignerToolbar } from './DesignerToolbar'
import { DesignerCanvas } from './DesignerCanvas'
import { DesignerPalette } from './DesignerPalette'
import { DesignerProperties } from './DesignerProperties'

interface VisualDesignerProps {
  value?: VisualTemplate
  onChange?: (template: VisualTemplate) => void
  onSave?: (template: VisualTemplate) => void
  modelFields?: { name: string; type: string; label?: string }[]
}

export function VisualDesigner({ value, onChange, onSave, modelFields = [] }: VisualDesignerProps) {
  const {
    template, isDirty, setTemplate,
    selectedIds, clearSelection,
    removeElement, duplicateElement,
    undo, redo,
  } = useDesignerStore()

  // Load template from props — only if it's a valid visual template structure
  useEffect(() => {
    if (value && value.header && value.body && value.footer) {
      setTemplate(value)
    }
    // If value is empty/invalid, keep the default template from createDefaultTemplate()
  }, []) // Only on mount

  // Propagate changes
  useEffect(() => {
    if (isDirty && onChange) {
      onChange(template)
    }
  }, [template, isDirty, onChange])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isCmd = e.metaKey || e.ctrlKey

      // Delete
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0 && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
          e.preventDefault()
          selectedIds.forEach(id => removeElement(id))
        }
      }

      // Ctrl+Z — Undo
      if (isCmd && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
      }

      // Ctrl+Shift+Z or Ctrl+Y — Redo
      if ((isCmd && e.key === 'z' && e.shiftKey) || (isCmd && e.key === 'y')) {
        e.preventDefault()
        redo()
      }

      // Ctrl+D — Duplicate
      if (isCmd && e.key === 'd') {
        e.preventDefault()
        selectedIds.forEach(id => duplicateElement(id))
      }

      // Ctrl+S — Save
      if (isCmd && e.key === 's') {
        e.preventDefault()
        handleSave()
      }

      // Escape — Deselect
      if (e.key === 'Escape') {
        clearSelection()
      }
    }

    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [selectedIds, removeElement, duplicateElement, undo, redo, clearSelection])

  const handleSave = useCallback(() => {
    if (onSave) {
      onSave(template)
      useDesignerStore.getState().setDirty(false)
    }
  }, [template, onSave])

  return (
    <TooltipProvider>
      <div className="flex flex-col h-full bg-background">
        {/* Toolbar */}
        <DesignerToolbar onSave={handleSave} />

        {/* 3-panel layout */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left: Element palette */}
          <DesignerPalette modelFields={modelFields} />

          {/* Center: Canvas */}
          <DesignerCanvas />

          {/* Right: Properties */}
          <DesignerProperties modelFields={modelFields} />
        </div>
      </div>
    </TooltipProvider>
  )
}
