import { useState, useEffect, useCallback, useRef } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Save, Settings, Loader2, Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { modelToEndpoint } from '@/lib/utils'
import { VisualDesigner } from '@/components/views/designer/VisualDesigner'
import { createDefaultTemplate, type VisualTemplate } from '@/components/views/designer/hooks/useDesignerStore'
import {
  TipTapDocumentEditor,
  createDefaultDocumentTemplate,
  isValidDocumentTemplate,
  type TipTapDocumentDefinition,
} from '@/components/views/designer/tiptap/TipTapDocumentEditor'

interface ReportTemplateEditorProps {
  token: string
  definition?: any
  recordId?: string
  onBack?: () => void
}

function isValidVisualTemplate(val: any): val is VisualTemplate {
  return val && typeof val === 'object' && val.header && val.body && val.footer
}

function ReportTemplateEditor({ token, recordId, onBack }: ReportTemplateEditorProps) {
  const [loading, setLoading] = useState(!!recordId)
  const [saving, setSaving] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [currentId, setCurrentId] = useState<string | undefined>(recordId)
  const [record, setRecord] = useState<Record<string, any>>({
    name: '',
    type: 'visual',
    model: '',
    category: 'General',
    description: '',
    module: '',
    folderId: null,
    paperSizeId: null,
    isSystem: false,
    sortOrder: 10,
    definition: null,
  })
  const [modelFields, setModelFields] = useState<{ name: string; type: string; label?: string }[]>([])
  const [previewing, setPreviewing] = useState(false)
  const [previewRecordId, setPreviewRecordId] = useState('')
  const [previewRecords, setPreviewRecords] = useState<{ id: string; name: string }[]>([])
  const [previewRecordsLoading, setPreviewRecordsLoading] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const saveRef = useRef<() => void>()

  // Keep saveRef current so Ctrl+S always captures latest state
  saveRef.current = () => handleSave()

  // Fetch record on mount (edit mode)
  useEffect(() => {
    if (recordId) fetchRecord(recordId)
  }, [recordId])

  // Fetch model schema when model changes
  useEffect(() => {
    if (!record.model || !token) return
    fetchModelSchema(record.model)
  }, [record.model, token])

  // Ctrl+S to save (only for non-visual types; visual designer handles its own Ctrl+S)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        if (record.type !== 'visual') {
          e.preventDefault()
          saveRef.current?.()
        }
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [record.type])

  async function fetchRecord(id: string) {
    setLoading(true)
    try {
      const res = await fetch(`/api/data/ReportTemplate/${id}`, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      })
      if (res.ok) {
        const { data } = await res.json()
        setRecord(data)
        setCurrentId(data.id)
      }
    } catch (err) {
      console.error('Failed to load template:', err)
      toast.error('Failed to load report template')
    } finally {
      setLoading(false)
    }
  }

  async function fetchModelSchema(model: string) {
    try {
      const endpoint = modelToEndpoint(model)
      const res = await fetch(`/api/v1/${endpoint}/schema`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        if (data?.fields) {
          setModelFields(
            Object.entries(data.fields).map(([name, def]: [string, any]) => ({
              name,
              type: def.type,
              label: def.string || name,
            }))
          )
        }
      }
    } catch {}
  }

  const handleSave = useCallback(async () => {
    if (saving) return
    setSaving(true)
    try {
      const url = currentId
        ? `/api/data/ReportTemplate/${currentId}`
        : '/api/data/ReportTemplate'

      // Strip system fields
      const { id, created_at, updated_at, created_by, updated_by, deleted_at, ...payload } = record

      const res = await fetch(url, {
        method: currentId ? 'PUT' : 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (res.ok) {
        const { data } = await res.json()
        setRecord(data)
        setCurrentId(data.id)
        setIsDirty(false)
        toast.success(currentId ? 'Template saved' : 'Template created')
      } else {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || 'Save failed')
      }
    } catch {
      toast.error('Save failed')
    } finally {
      setSaving(false)
    }
  }, [currentId, record, saving, token])

  function updateField(field: string, value: any) {
    setRecord(prev => ({ ...prev, [field]: value }))
    setIsDirty(true)
  }

  function handleDefinitionChange(newDef: any) {
    setRecord(prev => ({ ...prev, definition: newDef }))
    setIsDirty(true)
  }

  // VisualDesigner's save button triggers a full record save
  const handleVisualSave = useCallback((template: VisualTemplate) => {
    setRecord(prev => {
      const updated = { ...prev, definition: template }
      // Trigger save with the updated record
      setTimeout(() => handleSave(), 0)
      return updated
    })
  }, [handleSave])

  const fetchPreviewRecords = useCallback(async () => {
    if (!record.model) return
    setPreviewRecordsLoading(true)
    try {
      const endpoint = modelToEndpoint(record.model)
      const res = await fetch(`/api/data/${endpoint}?limit=20`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const { data } = await res.json()
        setPreviewRecords(
          (data || []).map((r: any) => ({ id: r.id, name: r.name || r.title || r.code || r.id }))
        )
      }
    } catch {}
    setPreviewRecordsLoading(false)
  }, [record.model, token])

  const handlePreview = useCallback(async () => {
    if (!record.model || !record.definition) {
      toast.error('Set a model and create a template before previewing')
      return
    }
    setPreviewing(true)
    try {
      const endpoint = modelToEndpoint(record.model)
      const res = await fetch(`/api/v1/${endpoint}/print-preview`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          template: record.definition,
          recordId: previewRecordId && previewRecordId !== '__none__' ? previewRecordId : undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Preview failed')
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      setPreviewOpen(false)
      // Clean up blob URL after a delay
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (err: any) {
      toast.error(err.message || 'Preview failed')
    } finally {
      setPreviewing(false)
    }
  }, [record.model, record.definition, previewRecordId, token])

  function getVisualDefinition(): VisualTemplate {
    return isValidVisualTemplate(record.definition) ? record.definition : createDefaultTemplate()
  }

  function getDocumentDefinition(): TipTapDocumentDefinition {
    return isValidDocumentTemplate(record.definition) ? record.definition : createDefaultDocumentTemplate()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-8rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const templateType = record.type || 'visual'

  return (
      <div className="flex flex-col h-[calc(100vh-8rem)] -m-4 md:-m-6">
        {/* ── Compact Toolbar ── */}
        <div className="flex items-center gap-2 px-3 h-12 border-b bg-background shrink-0">
          {/* Back */}
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onBack} title="Back to list">
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <Separator orientation="vertical" className="h-6" />

          {/* Name */}
          <Input
            value={record.name || ''}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="Template name..."
            className="h-8 w-52 text-sm font-medium"
          />

          {/* Type selector */}
          <select
            value={templateType}
            onChange={(e) => updateField('type', e.target.value)}
            className="h-8 w-[120px] text-xs rounded-md border border-input bg-transparent px-2 focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="visual">Visual</option>
            <option value="document">Document</option>
            <option value="table">Table</option>
            <option value="spreadsheet">Spreadsheet</option>
          </select>

          {/* Model */}
          <Input
            value={record.model || ''}
            onChange={(e) => updateField('model', e.target.value)}
            placeholder="Model name..."
            className="h-8 w-36 text-xs"
          />

          <Separator orientation="vertical" className="h-6" />

          {/* Settings popover */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8" title="Template settings">
                <Settings className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80" align="end">
              <div className="space-y-3">
                <h4 className="text-sm font-medium">Template Settings</h4>
                <Separator />
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs">Category</Label>
                    <Input
                      value={record.category || ''}
                      onChange={(e) => updateField('category', e.target.value)}
                      className="h-8 text-xs mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Module</Label>
                    <Input
                      value={record.module || ''}
                      onChange={(e) => updateField('module', e.target.value)}
                      className="h-8 text-xs mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Description</Label>
                    <Textarea
                      value={record.description || ''}
                      onChange={(e) => updateField('description', e.target.value)}
                      rows={3}
                      className="text-xs mt-1"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Sort Order</Label>
                      <Input
                        type="number"
                        value={record.sortOrder ?? 10}
                        onChange={(e) => updateField('sortOrder', parseInt(e.target.value) || 0)}
                        className="h-8 text-xs mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Version</Label>
                      <Input
                        value={record.version || 1}
                        disabled
                        className="h-8 text-xs mt-1"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">System Template</Label>
                    <Switch
                      checked={!!record.isSystem}
                      onCheckedChange={(v) => updateField('isSystem', v)}
                    />
                  </div>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Dirty indicator */}
          {isDirty && <span className="text-xs text-muted-foreground">Unsaved changes</span>}

          {/* Preview */}
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            disabled={!record.model || !record.definition}
            onClick={() => { setPreviewOpen(true); fetchPreviewRecords() }}
          >
            <Eye className="h-4 w-4 mr-1" />
            Preview
          </Button>
          <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
            <DialogContent className="sm:max-w-[400px]">
              <DialogHeader>
                <DialogTitle>Preview PDF</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 pt-2">
                <div>
                  <Label className="text-xs">Select Record (optional)</Label>
                  <select
                    value={previewRecordId || '__none__'}
                    onChange={(e) => setPreviewRecordId(e.target.value)}
                    className="h-8 w-full text-xs mt-1 rounded-md border border-input bg-transparent px-2 focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="__none__">
                      {previewRecordsLoading ? 'Loading...' : 'Sample data (no record)'}
                    </option>
                    {previewRecords.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Pick a {record.model || 'record'} to preview with real data
                  </p>
                </div>
                <Button size="sm" className="w-full h-8" onClick={handlePreview} disabled={previewing}>
                  {previewing ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Eye className="h-4 w-4 mr-1" />}
                  Generate Preview
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Save */}
          <Button size="sm" className="h-8" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Save
          </Button>
        </div>

        {/* ── Main Editor Area ── */}
        <div className="flex-1 min-h-0 overflow-hidden">
          {templateType === 'visual' && (
            <VisualDesigner
              value={getVisualDefinition()}
              onChange={handleDefinitionChange}
              onSave={handleVisualSave}
              modelFields={modelFields}
            />
          )}

          {templateType === 'document' && (
            <TipTapDocumentEditor
              value={getDocumentDefinition()}
              onChange={handleDefinitionChange}
              modelFields={modelFields}
            />
          )}

          {templateType === 'table' && (
            <div className="h-full p-4">
              <textarea
                className="w-full h-full font-mono text-xs border rounded-lg p-3 resize-none bg-background"
                value={
                  typeof record.definition === 'string'
                    ? record.definition
                    : JSON.stringify(record.definition, null, 2)
                }
                onChange={(e) => {
                  try {
                    handleDefinitionChange(JSON.parse(e.target.value))
                  } catch {
                    handleDefinitionChange(e.target.value)
                  }
                }}
              />
            </div>
          )}

          {templateType === 'spreadsheet' && (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              Spreadsheet editor coming soon
            </div>
          )}
        </div>
      </div>
  )
}

export default ReportTemplateEditor
