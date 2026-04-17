import { useCallback, useState, Component, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { PencilIcon, ExpandIcon, AlertTriangleIcon } from 'lucide-react'
import { VisualDesigner } from './VisualDesigner'
import { createDefaultTemplate, type VisualTemplate } from './hooks/useDesignerStore'

/** Error boundary to catch rendering crashes in the visual designer */
class DesignerErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (this.state.error) {
      return (
        <div className="flex flex-col items-center justify-center h-full p-8 text-center gap-3">
          <AlertTriangleIcon className="w-8 h-8 text-destructive" />
          <p className="text-sm font-medium">Designer failed to load</p>
          <p className="text-xs text-muted-foreground max-w-md">{this.state.error.message}</p>
          <Button variant="outline" size="sm" onClick={() => this.setState({ error: null })}>
            Retry
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}

/** Check if value is a valid visual template (has zone structure) */
function isValidVisualTemplate(val: any): val is VisualTemplate {
  return val && typeof val === 'object' && val.header && val.body && val.footer
}

interface ReportDefinitionFieldProps {
  value: any
  onChange: (value: any) => void
  formData?: Record<string, any>
  fieldDef?: Record<string, any>
  modelFields?: { name: string; type: string; label?: string }[]
}

export function ReportDefinitionField({
  value,
  onChange,
  formData,
  modelFields = [],
}: ReportDefinitionFieldProps) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const templateType = formData?.type || 'document'

  // Ensure a valid visual template structure — fall back to default if empty/invalid
  const visualValue: VisualTemplate = isValidVisualTemplate(value) ? value : createDefaultTemplate()

  const handleSave = useCallback((template: any) => {
    onChange(template)
  }, [onChange])

  // Visual designer
  if (templateType === 'visual') {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Visual Template Designer</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsFullscreen(true)}
          >
            <ExpandIcon className="w-4 h-4 mr-1" />
            Open Designer
          </Button>
        </div>

        {/* Inline preview */}
        <div className="border rounded-lg overflow-hidden" style={{ height: 400 }}>
          <DesignerErrorBoundary>
            <VisualDesigner
              value={visualValue}
              onChange={onChange}
              onSave={handleSave}
              modelFields={modelFields}
            />
          </DesignerErrorBoundary>
        </div>

        {/* Fullscreen dialog */}
        <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
          <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] p-0">
            <DesignerErrorBoundary>
              <VisualDesigner
                value={visualValue}
                onChange={onChange}
                onSave={(t) => {
                  handleSave(t)
                  setIsFullscreen(false)
                }}
                modelFields={modelFields}
              />
            </DesignerErrorBoundary>
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  // Spreadsheet — placeholder for now
  if (templateType === 'spreadsheet') {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Spreadsheet Template</span>
          <Button variant="outline" size="sm" disabled>
            <PencilIcon className="w-4 h-4 mr-1" />
            Open Editor
          </Button>
        </div>
        <div className="border rounded-lg p-4 text-center text-muted-foreground text-sm h-[200px] flex items-center justify-center">
          Spreadsheet editor coming soon
        </div>
      </div>
    )
  }

  // Document / Table — JSON editor fallback
  return (
    <div className="space-y-2">
      <span className="text-sm font-medium">Template Definition (JSON)</span>
      <textarea
        className="w-full font-mono text-xs border rounded-lg p-3 min-h-[300px] resize-y bg-background"
        value={typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
        onChange={(e) => {
          try {
            const parsed = JSON.parse(e.target.value)
            onChange(parsed)
          } catch {
            // Keep raw string while user is editing
            onChange(e.target.value)
          }
        }}
      />
    </div>
  )
}
