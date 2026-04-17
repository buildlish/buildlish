import React, { useState, useEffect, useMemo } from 'react'
import { useStudioStore } from '@/stores/studio'
import { useToken } from '@/core/AppContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  Search, GripVertical, Plus, CheckCircle2, X,
  Type, Hash, Calendar, ToggleLeft, Link, Mail, Phone,
  Globe, Palette, Code2, FileText, Star, Image, Lock,
  Loader2, ArrowRight,
} from 'lucide-react'

const FIELD_TYPES = [
  { type: 'string', icon: Type, label: 'Text', description: 'Short text' },
  { type: 'text', icon: FileText, label: 'Long Text', description: 'Multi-line' },
  { type: 'integer', icon: Hash, label: 'Number', description: 'Whole number' },
  { type: 'decimal', icon: Hash, label: 'Decimal', description: 'Decimal number' },
  { type: 'money', icon: Hash, label: 'Money', description: 'Currency amount' },
  { type: 'boolean', icon: ToggleLeft, label: 'Boolean', description: 'True/False' },
  { type: 'date', icon: Calendar, label: 'Date', description: 'Date picker' },
  { type: 'datetime', icon: Calendar, label: 'Date & Time', description: 'Date + time' },
  { type: 'email', icon: Mail, label: 'Email', description: 'Email address' },
  { type: 'phone', icon: Phone, label: 'Phone', description: 'Phone number' },
  { type: 'url', icon: Globe, label: 'URL', description: 'Web link' },
  { type: 'selection', icon: ToggleLeft, label: 'Selection', description: 'Dropdown' },
  { type: 'relation', icon: Link, label: 'Relation', description: 'Link to model' },
  { type: 'color', icon: Palette, label: 'Color', description: 'Color picker' },
  { type: 'json', icon: Code2, label: 'JSON', description: 'Structured data' },
  { type: 'file', icon: Image, label: 'File', description: 'File upload' },
  { type: 'rating', icon: Star, label: 'Rating', description: 'Star rating' },
  { type: 'password', icon: Lock, label: 'Password', description: 'Encrypted' },
]

interface SchemaField {
  name: string
  type: string
  required?: boolean
  label?: string
}

interface ModelInfo {
  tableName: string
  className: string
  schema: Record<string, any>
  fieldCount: number
}

export function StudioFieldPalette() {
  const token = useToken() || ''
  const [search, setSearch] = useState('')
  const [schemaFields, setSchemaFields] = useState<SchemaField[]>([])
  const [viewFields, setViewFields] = useState<Set<string>>(new Set())
  const [allModels, setAllModels] = useState<ModelInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newFieldDialog, setNewFieldDialog] = useState<{ type: string; label: string } | null>(null)
  const [newFieldName, setNewFieldName] = useState('')
  const [newFieldLabel, setNewFieldLabel] = useState('')
  const [newFieldRelation, setNewFieldRelation] = useState('')

  const currentModel = useStudioStore(s => s.currentModel)
  const currentViewId = useStudioStore(s => s.currentViewId)
  const addChange = useStudioStore(s => s.addChange)
  const setActiveTool = useStudioStore(s => s.setActiveTool)

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

  // Load model schema + view fields + all models list
  useEffect(() => {
    if (currentModel && token) {
      loadSchema()
      loadAllModels()
    }
  }, [currentModel, token])

  const loadSchema = async () => {
    if (!currentModel) return
    setLoading(true)
    try {
      // Fetch model schema
      const schemaRes = await fetch(`/api/v1/${currentModel}/schema`, { headers })
      const schemaData = await schemaRes.json()

      if (schemaData.data?.fields || schemaData.data?.schema) {
        const schema = schemaData.data.fields || schemaData.data.schema || {}
        const fields: SchemaField[] = Object.entries(schema).map(([name, def]: [string, any]) => ({
          name,
          type: def.type || 'string',
          required: def.required,
          label: def.string || def.label,
        }))
        setSchemaFields(fields)
      }

      // Fetch current view definition to know which fields are already shown
      if (currentViewId) {
        const viewRes = await fetch(`/api/maker/views/${currentModel}`, { headers })
        const viewData = await viewRes.json()
        if (viewData.data) {
          const views = Array.isArray(viewData.data) ? viewData.data : [viewData.data]
          const currentView = views.find((v: any) => v.id === currentViewId) || views[0]
          if (currentView) {
            const def = typeof currentView.definition === 'string'
              ? JSON.parse(currentView.definition)
              : currentView.definition
            const fieldsInView = new Set<string>(Object.keys(def?.fields || {}))
            // Also check layout
            if (def?.layout) {
              for (const g of [...(def.layout.header || []), ...(def.layout.footer || [])]) {
                for (const f of g.fields || []) fieldsInView.add(f)
              }
              for (const tab of def.layout.tabs || []) {
                for (const g of tab.groups || []) {
                  for (const f of g.fields || []) fieldsInView.add(f)
                }
              }
            }
            setViewFields(fieldsInView)
          }
        }
      }
    } catch (err) {
      console.error('Failed to load schema:', err)
    } finally {
      setLoading(false)
    }
  }

  const loadAllModels = async () => {
    try {
      const res = await fetch('/api/maker/schema-info', { headers })
      const data = await res.json()
      if (data.data?.models) setAllModels(data.data.models)
    } catch {
      // ignore
    }
  }

  // Split fields into "in view" and "not in view"
  const { fieldsInView, fieldsNotInView } = useMemo(() => {
    const systemFields = new Set(['id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy', 'created_at', 'updated_at', 'deleted_at'])
    const inView: SchemaField[] = []
    const notInView: SchemaField[] = []
    for (const f of schemaFields) {
      if (systemFields.has(f.name)) continue
      if (viewFields.has(f.name)) inView.push(f)
      else notInView.push(f)
    }
    return { fieldsInView: inView, fieldsNotInView: notInView }
  }, [schemaFields, viewFields])

  const filteredNotInView = useMemo(() =>
    fieldsNotInView.filter(f =>
      !search || f.name.toLowerCase().includes(search.toLowerCase()) || f.type.includes(search.toLowerCase()) || (f.label || '').toLowerCase().includes(search.toLowerCase())
    ),
    [fieldsNotInView, search]
  )

  const filteredNewTypes = useMemo(() =>
    FIELD_TYPES.filter(f => !search || f.label.toLowerCase().includes(search.toLowerCase()) || f.type.includes(search.toLowerCase())),
    [search]
  )

  // Add existing field to the current view
  const handleAddExistingField = async (fieldName: string) => {
    if (!currentViewId) { toast.error('No view selected'); return }
    try {
      await fetch(`/api/maker/views/${currentViewId}/customize`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          operations: [{ op: 'add_field', field: fieldName, position: 'end' }],
        }),
      })
      setViewFields(prev => new Set([...prev, fieldName]))
      await fetch('/api/maker/invalidate-cache', { method: 'POST', headers })
      toast.success(`Added "${fieldName}" to view`)
    } catch {
      toast.error('Failed to add field')
    }
  }

  // Open dialog to create a new custom field
  const handleNewFieldClick = (fieldType: string, label: string) => {
    setNewFieldDialog({ type: fieldType, label })
    setNewFieldName(`x_${fieldType}_`)
    setNewFieldLabel(`New ${label}`)
    setNewFieldRelation('')
  }

  // Actually create the new custom field via Maker API
  const handleCreateField = async () => {
    if (!currentModel || !newFieldDialog) return
    if (!newFieldName.startsWith('x_')) {
      toast.error('Custom field names must start with "x_"')
      return
    }
    setCreating(true)
    try {
      const definition: Record<string, any> = { type: newFieldDialog.type }
      if (newFieldDialog.type === 'relation' && newFieldRelation) {
        definition.type = 'uuid'
        definition.reference = { table: newFieldRelation, field: 'id', onDelete: 'SET NULL' }
      }
      if (newFieldDialog.type === 'selection') {
        definition.enum = ['option_1', 'option_2', 'option_3']
        definition.enumName = `${currentModel}_${newFieldName}_enum`
      }

      // Create the field via Maker API — this adds the DB column + registers the field
      const res = await fetch('/api/maker/fields', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tableName: currentModel,
          fieldName: newFieldName,
          label: newFieldLabel,
          fieldType: newFieldDialog.type,
          definition,
          addToViews: currentViewId ? [currentViewId] : [],
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        toast.error(data.error || 'Failed to create field')
        setCreating(false)
        return
      }

      // Also add to the current view
      if (currentViewId) {
        await fetch(`/api/maker/views/${currentViewId}/customize`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            operations: [{ op: 'add_field', field: newFieldName, position: 'end' }],
          }),
        })
      }

      await fetch('/api/maker/invalidate-cache', { method: 'POST', headers })

      toast.success(`Field "${newFieldLabel}" created and added to view`)
      setNewFieldDialog(null)
      setCreating(false)

      // Refresh schema
      await loadSchema()
    } catch (err: any) {
      toast.error(`Error: ${err.message}`)
      setCreating(false)
    }
  }

  return (
    <>
      <div
        data-studio-ui
        className="fixed left-3 top-14 bottom-3 w-72 z-[9999] bg-background border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b">
          <div className="flex items-center gap-2">
            <Plus size={14} className="text-violet-400" />
            <span className="text-xs font-semibold">Add Field</span>
            {currentModel && <Badge variant="secondary" className="text-[9px] h-4">{currentModel}</Badge>}
          </div>
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setActiveTool('select')}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Search */}
        <div className="px-2 py-1.5 border-b">
          <div className="relative">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search fields..."
              className="h-7 pl-7 text-xs"
            />
          </div>
        </div>

        <ScrollArea className="flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="p-2 space-y-3">
              {/* Fields NOT in current view (can be added) */}
              {filteredNotInView.length > 0 && (
                <div>
                  <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1 mb-1.5">
                    Available Fields ({filteredNotInView.length})
                  </div>
                  <div className="space-y-0.5">
                    {filteredNotInView.map(f => (
                      <button
                        key={f.name}
                        onClick={() => handleAddExistingField(f.name)}
                        className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md hover:bg-muted transition-colors text-left group"
                      >
                        <Badge variant="outline" className="text-[9px] h-4 w-14 justify-center shrink-0">{f.type}</Badge>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-foreground truncate">{f.label || f.name}</div>
                          {f.label && f.label !== f.name && (
                            <div className="text-[9px] text-muted-foreground font-mono truncate">{f.name}</div>
                          )}
                        </div>
                        <ArrowRight size={12} className="text-muted-foreground opacity-0 group-hover:opacity-100 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Fields already in view */}
              {fieldsInView.length > 0 && (
                <div>
                  <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1 mb-1.5">
                    In View ({fieldsInView.length})
                  </div>
                  <div className="space-y-0.5">
                    {fieldsInView.slice(0, 15).map(f => (
                      <div key={f.name} className="flex items-center gap-2 px-2 py-1 text-xs text-muted-foreground">
                        <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                        <span className="truncate">{f.label || f.name}</span>
                        <Badge variant="outline" className="text-[9px] h-4 shrink-0 ml-auto">{f.type}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Separator />

              {/* Create new custom field */}
              <div>
                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1 mb-1.5">
                  Create New Field
                </div>
                <div className="space-y-0.5">
                  {filteredNewTypes.map(f => {
                    const Icon = f.icon
                    return (
                      <button
                        key={f.type}
                        onClick={() => handleNewFieldClick(f.type, f.label)}
                        className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md hover:bg-muted transition-colors group"
                      >
                        <div className="w-6 h-6 rounded bg-violet-500/10 border border-violet-500/20 flex items-center justify-center shrink-0">
                          <Icon size={12} className="text-violet-400" />
                        </div>
                        <div className="text-left min-w-0 flex-1">
                          <div className="text-xs text-foreground">{f.label}</div>
                          <div className="text-[9px] text-muted-foreground">{f.description}</div>
                        </div>
                        <Plus size={12} className="text-muted-foreground opacity-0 group-hover:opacity-100 shrink-0" />
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </ScrollArea>
      </div>

      {/* New Field Dialog */}
      <Dialog open={!!newFieldDialog} onOpenChange={() => setNewFieldDialog(null)}>
        <DialogContent data-studio-ui className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">Create Custom Field</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Field Name</Label>
              <Input
                value={newFieldName}
                onChange={e => setNewFieldName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                placeholder="x_my_field"
                className="h-8 text-xs font-mono mt-1"
              />
              <p className="text-[10px] text-muted-foreground mt-0.5">Must start with "x_" (custom field prefix)</p>
            </div>
            <div>
              <Label className="text-xs">Label</Label>
              <Input
                value={newFieldLabel}
                onChange={e => setNewFieldLabel(e.target.value)}
                placeholder="My Custom Field"
                className="h-8 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">Type</Label>
              <div className="mt-1 flex items-center gap-2">
                <Badge variant="secondary">{newFieldDialog?.type}</Badge>
                <span className="text-xs text-muted-foreground">{newFieldDialog?.label}</span>
              </div>
            </div>
            {newFieldDialog?.type === 'relation' && (
              <div>
                <Label className="text-xs">Related Model</Label>
                <Select value={newFieldRelation} onValueChange={setNewFieldRelation}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue placeholder="Select model..." /></SelectTrigger>
                  <SelectContent>
                    {allModels.map(m => (
                      <SelectItem key={m.tableName} value={m.tableName} className="text-xs">
                        {m.className} ({m.tableName})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="rounded-md bg-muted/50 p-2 text-[10px] text-muted-foreground">
              <strong>Model:</strong> {currentModel}<br />
              <strong>Column:</strong> {newFieldName} ({newFieldDialog?.type})
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setNewFieldDialog(null)}>Cancel</Button>
            <Button size="sm" onClick={handleCreateField} disabled={creating || !newFieldName.startsWith('x_')}>
              {creating ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
              Create Field
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
