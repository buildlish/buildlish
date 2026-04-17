import React, { useState, useEffect, useRef } from 'react'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import {
  GripVertical, Plus, Trash2, Layout, X, Eye, Search,
  ChevronDown, Columns2, SplitSquareHorizontal,
  PanelTop, PanelBottom, Settings2, EyeOff, Asterisk,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { renderField } from '@/components/views/fields'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerToolbar } from './MakerToolbar'
import { toast } from 'sonner'

// ── Types ──

interface LayoutField {
  id: string
  fieldName: string
}

interface LayoutGroup {
  id: string
  string: string
  columns: number
  collapsible?: boolean
  fields: LayoutField[]
}

interface LayoutTab {
  id: string
  name: string
  groups: LayoutGroup[]
}

interface FormLayout {
  header: LayoutGroup[]
  tabs: LayoutTab[]
  footer: LayoutGroup[]
}

// Field property overrides stored per-field in the designer
interface FieldOverrides {
  string?: string           // custom label
  hidden?: boolean
  readonly?: boolean
  required?: boolean
  default?: string
  depends_on?: string       // visibility condition
  mandatory_depends_on?: string
  read_only_depends_on?: string
  fetch_from?: string       // auto-populate from linked record
  in_list_view?: boolean
  in_standard_filter?: boolean
  allow_in_quick_entry?: boolean
  description?: string      // help text
  placeholder?: string
  colspan?: number
}

// ── Helpers ──

let _uid = 0
const uid = (prefix: string) => `${prefix}_${++_uid}_${Date.now()}`

const defaultLayout = (): FormLayout => ({
  header: [{ id: uid('grp'), string: '', columns: 2, fields: [] }],
  tabs: [{ id: uid('tab'), name: 'Details', groups: [{ id: uid('grp'), string: '', columns: 2, fields: [] }] }],
  footer: [],
})

const SYSTEM_FIELDS = ['id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy', 'companyId']

// Field type categories (ERPNext-inspired)
const FIELD_CATEGORIES: Record<string, string[]> = {
  'Text': ['string', 'text', 'html', 'email', 'phone', 'url', 'slug', 'password'],
  'Number': ['integer', 'decimal', 'float', 'money', 'rating'],
  'Date/Time': ['date', 'time', 'timestamptz'],
  'Choice': ['boolean', 'enum'],
  'Relation': ['many2one', 'one2many', 'many2many'],
  'Other': ['uuid', 'jsonb', 'json', 'file', 'color'],
}

function getFieldCategory(type: string): string {
  for (const [cat, types] of Object.entries(FIELD_CATEGORIES)) {
    if (types.includes(type)) return cat
  }
  return 'Other'
}

function getFieldIcon(type: string): string {
  const icons: Record<string, string> = {
    string: 'Aa', text: 'T', html: '<>', integer: '#', decimal: '.0', float: '.0',
    money: '$', boolean: '☑', date: '📅', time: '🕐', timestamptz: '📅',
    email: '@', phone: '📞', url: '🔗', many2one: '→', one2many: '←',
    many2many: '⇄', enum: '☰', file: '📎', color: '🎨', rating: '★',
    uuid: 'id', jsonb: '{}', json: '{}', slug: '//', password: '🔒',
  }
  return icons[type] || '?'
}

// ── Component ──

interface FormDesignerProps {
  token: string
}

export function FormDesigner({ token }: FormDesignerProps) {
  const targetModel = useMakerStore((s) => s.targetModel)
  const registeredModels = useMakerStore((s) => s.registeredModels)
  const setTargetModel = useMakerStore((s) => s.setTargetModel)
  const setDirty = useMakerStore((s) => s.setDirty)

  const [layout, setLayout] = useState<FormLayout>(defaultLayout())
  const [availableFields, setAvailableFields] = useState<string[]>([])
  const [fieldDefs, setFieldDefs] = useState<Record<string, any>>({})
  const [fieldOverrides, setFieldOverrides] = useState<Record<string, FieldOverrides>>({})
  const [selectedElement, setSelectedElement] = useState<{ type: 'field' | 'group' | 'tab'; id: string } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<string>('')
  const [previewMode, setPreviewMode] = useState(false)
  const [paletteSearch, setPaletteSearch] = useState('')
  const [paletteCategory, setPaletteCategory] = useState<string>('all')
  const [editingLabel, setEditingLabel] = useState<string | null>(null)
  const labelInputRef = useRef<HTMLInputElement>(null)

  // Load view when target model changes
  useEffect(() => {
    if (!targetModel) return
    loadView()
  }, [targetModel])

  // Focus label input when inline editing
  useEffect(() => {
    if (editingLabel && labelInputRef.current) {
      labelInputRef.current.focus()
      labelInputRef.current.select()
    }
  }, [editingLabel])

  const resolveModelName = (): string => {
    if (!targetModel) return ''
    if (/[A-Z]/.test(targetModel)) return targetModel
    const modelInfo = registeredModels.find((m) => m.tableName === targetModel)
    return modelInfo?.className || targetModel
  }

  const loadView = async () => {
    if (!targetModel) return
    setLoading(true)
    try {
      const modelName = resolveModelName()
      const res = await fetch(`/api/views/${encodeURIComponent(modelName)}/form`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        const fallbackRes = await fetch(`/api/maker/views/${encodeURIComponent(modelName)}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const fallbackData = await fallbackRes.json()
        if (fallbackData.success && fallbackData.data) {
          const formView = fallbackData.data.find((v: any) => v.type === 'form')
          if (formView) {
            applyViewDefinition(formView)
            return
          }
        }
        toast.error('No form view found for this model')
        return
      }

      const data = await res.json()
      if (data.data) {
        const def = data.data
        applyViewDefinition({ id: def.id, definition: def })
      } else {
        toast.error('No form view found for this model')
      }
    } catch {
      toast.error('Failed to load view')
    } finally {
      setLoading(false)
    }
  }

  const applyViewDefinition = (formView: any) => {
    setViewId(formView.id)
    const def = typeof formView.definition === 'string' ? JSON.parse(formView.definition) : formView.definition

    if (def.fields) {
      setFieldDefs(def.fields)
    }

    if (def.layout) {
      const newLayout: FormLayout = {
        header: (def.layout.header || []).map((g: any) => ({
          id: uid('grp'),
          string: g.string || '',
          columns: g.columns || 2,
          collapsible: g.collapsible || false,
          fields: (g.fields || []).map((f: string) => ({ id: uid('fld'), fieldName: f })),
        })),
        tabs: (def.layout.tabs || []).map((t: any) => ({
          id: uid('tab'),
          name: t.name || '',
          groups: (t.groups || []).map((g: any) => ({
            id: uid('grp'),
            string: g.string || '',
            columns: g.columns || 2,
            collapsible: g.collapsible || false,
            fields: (g.fields || []).map((f: string) => ({ id: uid('fld'), fieldName: f })),
          })),
        })),
        footer: (def.layout.footer || []).map((g: any) => ({
          id: uid('grp'),
          string: g.string || '',
          columns: g.columns || 1,
          collapsible: g.collapsible || false,
          fields: (g.fields || []).map((f: string) => ({ id: uid('fld'), fieldName: f })),
        })),
      }
      setLayout(newLayout)
      if (newLayout.tabs.length > 0) {
        setActiveTab(newLayout.tabs[0].id)
      }
    } else if (def.fields) {
      const fieldNames = Object.keys(def.fields).filter((f) => !SYSTEM_FIELDS.includes(f))
      const newLayout: FormLayout = {
        header: [{ id: uid('grp'), string: '', columns: 2, fields: fieldNames.map((f) => ({ id: uid('fld'), fieldName: f })) }],
        tabs: [],
        footer: [],
      }
      setLayout(newLayout)
    }

    // Load field overrides if stored
    if (def.fieldOverrides) {
      setFieldOverrides(def.fieldOverrides)
    }
  }

  const getAllFieldNames = (): string[] => {
    const names: string[] = []
    for (const g of layout.header) names.push(...g.fields.map((f) => f.fieldName))
    for (const t of layout.tabs) for (const g of t.groups) names.push(...g.fields.map((f) => f.fieldName))
    for (const g of layout.footer) names.push(...g.fields.map((f) => f.fieldName))
    return names
  }

  // Recalculate available fields whenever layout changes
  useEffect(() => {
    if (!targetModel) return
    const used = getAllFieldNames()
    const allFields = Object.keys(fieldDefs).length > 0
      ? Object.keys(fieldDefs)
      : (() => {
          const modelDef = registeredModels.find((m) => m.tableName === targetModel)
          return modelDef ? Object.keys(modelDef.schema) : []
        })()
    const filtered = allFields.filter((k) => !SYSTEM_FIELDS.includes(k) && !used.includes(k))
    setAvailableFields(filtered)
  }, [layout, targetModel, registeredModels, fieldDefs])

  // Filtered palette fields
  const filteredPaletteFields = availableFields.filter((f) => {
    const def = fieldDefs[f]
    const label = def?.string || f
    const matchesSearch = !paletteSearch || label.toLowerCase().includes(paletteSearch.toLowerCase()) || f.toLowerCase().includes(paletteSearch.toLowerCase())
    const matchesCategory = paletteCategory === 'all' || (def && getFieldCategory(def.type) === paletteCategory)
    return matchesSearch && matchesCategory
  })

  const removeField = (fieldId: string) => {
    setLayout((prev) => {
      const removeFromGroups = (groups: LayoutGroup[]) =>
        groups.map((g) => ({ ...g, fields: g.fields.filter((f) => f.id !== fieldId) }))
      return {
        header: removeFromGroups(prev.header),
        tabs: prev.tabs.map((t) => ({ ...t, groups: removeFromGroups(t.groups) })),
        footer: removeFromGroups(prev.footer),
      }
    })
    setSelectedElement(null)
    setDirty(true)
  }

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return

    const { source, destination, type } = result
    const newLayout = JSON.parse(JSON.stringify(layout)) as FormLayout

    if (type === 'field') {
      const findContainer = (droppableId: string): LayoutField[] | null => {
        if (droppableId === 'palette') return null
        for (const g of newLayout.header) if (g.id === droppableId) return g.fields
        for (const t of newLayout.tabs) for (const g of t.groups) if (g.id === droppableId) return g.fields
        for (const g of newLayout.footer) if (g.id === droppableId) return g.fields
        return null
      }

      if (source.droppableId === 'palette') {
        const fieldName = filteredPaletteFields[source.index]
        const destFields = findContainer(destination.droppableId)
        if (destFields) {
          destFields.splice(destination.index, 0, { id: uid('fld'), fieldName })
        }
      } else {
        const srcFields = findContainer(source.droppableId)
        const destFields = findContainer(destination.droppableId)
        if (srcFields && destFields) {
          const [moved] = srcFields.splice(source.index, 1)
          destFields.splice(destination.index, 0, moved)
        }
      }
    } else if (type === 'tab') {
      const [moved] = newLayout.tabs.splice(source.index, 1)
      newLayout.tabs.splice(destination.index, 0, moved)
    }

    setLayout(newLayout)
    setDirty(true)
  }

  const addTab = () => {
    const newTab = { id: uid('tab'), name: `Tab ${layout.tabs.length + 1}`, groups: [{ id: uid('grp'), string: '', columns: 2, fields: [] }] }
    setLayout((prev) => ({ ...prev, tabs: [...prev.tabs, newTab] }))
    setActiveTab(newTab.id)
    setDirty(true)
  }

  const removeTab = (tabId: string) => {
    setLayout((prev) => {
      const newTabs = prev.tabs.filter((t) => t.id !== tabId)
      return { ...prev, tabs: newTabs }
    })
    if (activeTab === tabId) {
      setActiveTab(layout.tabs.find((t) => t.id !== tabId)?.id || '')
    }
    setSelectedElement(null)
    setDirty(true)
  }

  const addGroup = (section: 'header' | 'tab' | 'footer', tabId?: string) => {
    const newGroup = { id: uid('grp'), string: '', columns: 2, fields: [] }
    setLayout((prev) => {
      if (section === 'header') return { ...prev, header: [...prev.header, newGroup] }
      if (section === 'footer') return { ...prev, footer: [...prev.footer, newGroup] }
      return {
        ...prev,
        tabs: prev.tabs.map((t) =>
          t.id === tabId ? { ...t, groups: [...t.groups, newGroup] } : t
        ),
      }
    })
    setDirty(true)
  }

  const removeGroup = (groupId: string) => {
    setLayout((prev) => ({
      header: prev.header.filter((g) => g.id !== groupId),
      tabs: prev.tabs.map((t) => ({ ...t, groups: t.groups.filter((g) => g.id !== groupId) })),
      footer: prev.footer.filter((g) => g.id !== groupId),
    }))
    setSelectedElement(null)
    setDirty(true)
  }

  // ── Inline label editing (ERPNext-inspired double-click) ──
  const startInlineEdit = (fieldId: string) => {
    setEditingLabel(fieldId)
  }

  const finishInlineEdit = (fieldId: string, fieldName: string, newLabel: string) => {
    if (newLabel.trim() && newLabel !== (fieldDefs[fieldName]?.string || fieldName)) {
      setFieldOverrides((prev) => ({
        ...prev,
        [fieldName]: { ...prev[fieldName], string: newLabel.trim() },
      }))
      setDirty(true)
    }
    setEditingLabel(null)
  }

  // ── Field override helpers ──
  const updateFieldOverride = (fieldName: string, key: keyof FieldOverrides, value: any) => {
    setFieldOverrides((prev) => ({
      ...prev,
      [fieldName]: { ...prev[fieldName], [key]: value },
    }))
    setDirty(true)
  }

  const getEffectiveFieldDef = (fieldName: string) => {
    const base = fieldDefs[fieldName] || {}
    const overrides = fieldOverrides[fieldName] || {}
    return { ...base, ...overrides }
  }

  // ── Save ──
  const handleSave = async () => {
    if (!viewId || !targetModel) {
      toast.error('No view loaded to save')
      return
    }
    setSaving(true)
    try {
      const operations = [{
        op: 'replace_layout',
        layout: {
          header: layout.header.map((g) => ({
            ...(g.string ? { string: g.string } : {}),
            columns: g.columns,
            ...(g.collapsible ? { collapsible: true } : {}),
            fields: g.fields.map((f) => f.fieldName),
          })),
          tabs: layout.tabs.map((t) => ({
            name: t.name,
            groups: t.groups.map((g) => ({
              ...(g.string ? { string: g.string } : {}),
              columns: g.columns,
              ...(g.collapsible ? { collapsible: true } : {}),
              fields: g.fields.map((f) => f.fieldName),
            })),
          })),
          footer: layout.footer.map((g) => ({
            ...(g.string ? { string: g.string } : {}),
            columns: g.columns,
            ...(g.collapsible ? { collapsible: true } : {}),
            fields: g.fields.map((f) => f.fieldName),
          })),
        },
      }]

      // Include field overrides if any exist
      if (Object.keys(fieldOverrides).length > 0) {
        operations.push({ op: 'set_field_overrides', layout: fieldOverrides as any })
      }

      const res = await fetch(`/api/maker/views/${viewId}/customize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ model: targetModel, operations }),
      })
      const data = await res.json()
      if (data.success) {
        setDirty(false)
        toast.success('Form layout saved')
      } else {
        toast.error(data.error || 'Failed to save')
      }
    } catch {
      toast.error('Failed to save layout')
    } finally {
      setSaving(false)
    }
  }

  // ── Render a realistic field preview (like FormView) ──
  const renderFieldPreview = (fieldName: string, fieldDef: any) => {
    const effective = getEffectiveFieldDef(fieldName)
    const isHidden = effective.hidden

    if (isHidden && !previewMode) {
      return (
        <div className="space-y-1.5 opacity-40">
          <Label className="text-sm font-medium flex items-center gap-1">
            <EyeOff className="h-3 w-3" />
            {effective.string || fieldName}
            <Badge variant="outline" className="text-[9px] ml-1">hidden</Badge>
          </Label>
          <Input disabled placeholder="Hidden field" className="bg-muted/50 h-8" />
        </div>
      )
    }

    if (isHidden && previewMode) return null

    if (!fieldDef) {
      return (
        <div className="space-y-1.5">
          <Label className="text-sm font-medium">{fieldName}</Label>
          <Input disabled placeholder={fieldName} className="bg-muted/50" />
        </div>
      )
    }

    return renderField({
      fieldName,
      fieldDef: effective,
      value: effective.type === 'boolean' ? false : effective.default || undefined,
      onChange: () => {},
      token,
      readonly: true,
      formData: {},
    })
  }

  // ── Properties panel ──
  const renderProperties = () => {
    if (!selectedElement) {
      return (
        <div className="p-4 space-y-3">
          <div className="text-center py-8">
            <Settings2 className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
            <p className="text-sm text-muted-foreground">Select a field, section, or tab to edit its properties</p>
          </div>
          <Separator />
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">QUICK ACTIONS</Label>
            <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={() => addGroup('header')}>
              <PanelTop className="h-3.5 w-3.5 mr-2" /> Add Header Section
            </Button>
            <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={addTab}>
              <SplitSquareHorizontal className="h-3.5 w-3.5 mr-2" /> Add Tab
            </Button>
            <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={() => addGroup('footer')}>
              <PanelBottom className="h-3.5 w-3.5 mr-2" /> Add Footer Section
            </Button>
          </div>
        </div>
      )
    }

    if (selectedElement.type === 'tab') {
      const tab = layout.tabs.find((t) => t.id === selectedElement.id)
      if (!tab) return null
      return (
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <SplitSquareHorizontal className="h-4 w-4 text-primary" />
            <Label className="text-xs font-semibold text-primary uppercase tracking-wider">Tab Break</Label>
          </div>
          <Separator />
          <div>
            <Label className="text-xs text-muted-foreground">Label</Label>
            <Input
              value={tab.name}
              onChange={(e) => {
                setLayout((prev) => ({
                  ...prev,
                  tabs: prev.tabs.map((t) => t.id === tab.id ? { ...t, name: e.target.value } : t),
                }))
                setDirty(true)
              }}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Groups in Tab</Label>
            <p className="text-sm">{tab.groups.length} section(s)</p>
          </div>
          <Separator />
          <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => addGroup('tab', tab.id)}>
            <Plus className="h-3 w-3 mr-1" /> Add Section to Tab
          </Button>
          <Button variant="destructive" size="sm" className="w-full text-xs" onClick={() => removeTab(tab.id)}>
            <Trash2 className="h-3 w-3 mr-1" /> Remove Tab
          </Button>
        </div>
      )
    }

    if (selectedElement.type === 'group') {
      const findGroup = (): LayoutGroup | null => {
        for (const g of layout.header) if (g.id === selectedElement.id) return g
        for (const t of layout.tabs) for (const g of t.groups) if (g.id === selectedElement.id) return g
        for (const g of layout.footer) if (g.id === selectedElement.id) return g
        return null
      }
      const group = findGroup()
      if (!group) return null
      return (
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Columns2 className="h-4 w-4 text-primary" />
            <Label className="text-xs font-semibold text-primary uppercase tracking-wider">Section Break</Label>
          </div>
          <Separator />
          <div>
            <Label className="text-xs text-muted-foreground">Label</Label>
            <Input
              value={group.string}
              placeholder="Section title (optional)"
              onChange={(e) => {
                const update = (grps: LayoutGroup[]) =>
                  grps.map((g) => g.id === group.id ? { ...g, string: e.target.value } : g)
                setLayout((prev) => ({
                  header: update(prev.header),
                  tabs: prev.tabs.map((t) => ({ ...t, groups: update(t.groups) })),
                  footer: update(prev.footer),
                }))
                setDirty(true)
              }}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Columns</Label>
            <Select
              value={String(group.columns)}
              onValueChange={(v) => {
                const cols = parseInt(v)
                const update = (grps: LayoutGroup[]) =>
                  grps.map((g) => g.id === group.id ? { ...g, columns: cols } : g)
                setLayout((prev) => ({
                  header: update(prev.header),
                  tabs: prev.tabs.map((t) => ({ ...t, groups: update(t.groups) })),
                  footer: update(prev.footer),
                }))
                setDirty(true)
              }}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 Column</SelectItem>
                <SelectItem value="2">2 Columns</SelectItem>
                <SelectItem value="3">3 Columns</SelectItem>
                <SelectItem value="4">4 Columns</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Collapsible</Label>
            <Switch
              checked={group.collapsible || false}
              onCheckedChange={(v) => {
                const update = (grps: LayoutGroup[]) =>
                  grps.map((g) => g.id === group.id ? { ...g, collapsible: v } : g)
                setLayout((prev) => ({
                  header: update(prev.header),
                  tabs: prev.tabs.map((t) => ({ ...t, groups: update(t.groups) })),
                  footer: update(prev.footer),
                }))
                setDirty(true)
              }}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Fields</Label>
            <p className="text-sm">{group.fields.length} field(s)</p>
          </div>
          <Separator />
          <Button variant="destructive" size="sm" className="w-full text-xs" onClick={() => removeGroup(group.id)}>
            <Trash2 className="h-3 w-3 mr-1" /> Remove Section
          </Button>
        </div>
      )
    }

    if (selectedElement.type === 'field') {
      const findField = (): { field: LayoutField; groupId: string } | null => {
        for (const g of layout.header) for (const f of g.fields) if (f.id === selectedElement.id) return { field: f, groupId: g.id }
        for (const t of layout.tabs) for (const g of t.groups) for (const f of g.fields) if (f.id === selectedElement.id) return { field: f, groupId: g.id }
        for (const g of layout.footer) for (const f of g.fields) if (f.id === selectedElement.id) return { field: f, groupId: g.id }
        return null
      }
      const result = findField()
      if (!result) return null
      const { field } = result
      const baseDef = fieldDefs[field.fieldName] || {}
      const overrides = fieldOverrides[field.fieldName] || {}

      return (
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
            {/* Field header */}
            <div className="flex items-center gap-2">
              <span className="text-lg">{getFieldIcon(baseDef.type || 'string')}</span>
              <div>
                <p className="text-sm font-semibold">{overrides.string || baseDef.string || field.fieldName}</p>
                <p className="text-[10px] font-mono text-muted-foreground">{field.fieldName}</p>
              </div>
            </div>
            <Badge variant="outline" className="text-xs">{baseDef.type || 'unknown'}</Badge>
            <Separator />

            {/* Label override */}
            <div>
              <Label className="text-xs text-muted-foreground">Label</Label>
              <Input
                value={overrides.string ?? baseDef.string ?? ''}
                placeholder={field.fieldName}
                onChange={(e) => updateFieldOverride(field.fieldName, 'string', e.target.value)}
              />
            </div>

            {/* Description / Help text */}
            <div>
              <Label className="text-xs text-muted-foreground">Description</Label>
              <Textarea
                value={overrides.description ?? baseDef.description ?? ''}
                placeholder="Help text shown below the field"
                rows={2}
                onChange={(e) => updateFieldOverride(field.fieldName, 'description', e.target.value)}
              />
            </div>

            {/* Default value */}
            <div>
              <Label className="text-xs text-muted-foreground">Default Value</Label>
              <Input
                value={overrides.default ?? baseDef.default ?? ''}
                placeholder="Optional"
                onChange={(e) => updateFieldOverride(field.fieldName, 'default', e.target.value)}
              />
            </div>

            <Separator />
            <Label className="text-xs font-medium text-muted-foreground">DISPLAY</Label>

            {/* Column span */}
            <div>
              <Label className="text-xs text-muted-foreground">Column Span</Label>
              <Select
                value={String(overrides.colspan ?? baseDef.colspan ?? 1)}
                onValueChange={(v) => updateFieldOverride(field.fieldName, 'colspan', parseInt(v))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 Column</SelectItem>
                  <SelectItem value="2">Full Width (2 Columns)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Toggle switches */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Mandatory</Label>
                <Switch
                  checked={overrides.required ?? baseDef.required ?? false}
                  onCheckedChange={(v) => updateFieldOverride(field.fieldName, 'required', v)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">Read Only</Label>
                <Switch
                  checked={overrides.readonly ?? baseDef.readonly ?? false}
                  onCheckedChange={(v) => updateFieldOverride(field.fieldName, 'readonly', v)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">Hidden</Label>
                <Switch
                  checked={overrides.hidden ?? false}
                  onCheckedChange={(v) => updateFieldOverride(field.fieldName, 'hidden', v)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">In List View</Label>
                <Switch
                  checked={overrides.in_list_view ?? baseDef.in_list_view ?? false}
                  onCheckedChange={(v) => updateFieldOverride(field.fieldName, 'in_list_view', v)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">In Standard Filter</Label>
                <Switch
                  checked={overrides.in_standard_filter ?? false}
                  onCheckedChange={(v) => updateFieldOverride(field.fieldName, 'in_standard_filter', v)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">Quick Entry</Label>
                <Switch
                  checked={overrides.allow_in_quick_entry ?? false}
                  onCheckedChange={(v) => updateFieldOverride(field.fieldName, 'allow_in_quick_entry', v)}
                />
              </div>
            </div>

            <Separator />
            <Label className="text-xs font-medium text-muted-foreground">CONDITIONAL LOGIC</Label>

            {/* Depends On (ERPNext-inspired) */}
            <div>
              <Label className="text-xs text-muted-foreground">Depends On (Visible When)</Label>
              <Input
                value={overrides.depends_on ?? ''}
                placeholder="e.g. [['status','=','active']]"
                className="font-mono text-xs"
                onChange={(e) => updateFieldOverride(field.fieldName, 'depends_on', e.target.value)}
              />
              <p className="text-[10px] text-muted-foreground mt-0.5">Domain expression for visibility</p>
            </div>

            <div>
              <Label className="text-xs text-muted-foreground">Mandatory Depends On</Label>
              <Input
                value={overrides.mandatory_depends_on ?? ''}
                placeholder="e.g. [['type','=','company']]"
                className="font-mono text-xs"
                onChange={(e) => updateFieldOverride(field.fieldName, 'mandatory_depends_on', e.target.value)}
              />
            </div>

            <div>
              <Label className="text-xs text-muted-foreground">Read Only Depends On</Label>
              <Input
                value={overrides.read_only_depends_on ?? ''}
                placeholder="e.g. [['status','=','locked']]"
                className="font-mono text-xs"
                onChange={(e) => updateFieldOverride(field.fieldName, 'read_only_depends_on', e.target.value)}
              />
            </div>

            {/* Fetch From (ERPNext-inspired) */}
            {(baseDef.type === 'many2one' || baseDef.relation) && (
              <>
                <Separator />
                <Label className="text-xs font-medium text-muted-foreground">AUTO-POPULATE</Label>
                <div>
                  <Label className="text-xs text-muted-foreground">Fetch From</Label>
                  <Input
                    value={overrides.fetch_from ?? ''}
                    placeholder="e.g. customerId.email"
                    className="font-mono text-xs"
                    onChange={(e) => updateFieldOverride(field.fieldName, 'fetch_from', e.target.value)}
                  />
                  <p className="text-[10px] text-muted-foreground mt-0.5">Auto-populate from linked record field</p>
                </div>
              </>
            )}

            <Separator />
            <Button variant="destructive" size="sm" className="w-full text-xs" onClick={() => removeField(field.id)}>
              <Trash2 className="h-3 w-3 mr-1" /> Remove from Layout
            </Button>
          </div>
        </ScrollArea>
      )
    }

    return null
  }

  // ── Render a group (matching FormView's renderGroup) ──
  const renderDesignerGroup = (group: LayoutGroup) => {
    const cols = group.columns || 2
    const isSelected = selectedElement?.id === group.id

    return (
      <Droppable droppableId={group.id} type="field">
        {(provided, snapshot) => (
          <div
            className={cn(
              'relative rounded-md transition-colors',
              !previewMode && isSelected && 'ring-2 ring-primary ring-offset-2',
              !previewMode && snapshot.isDraggingOver && 'bg-primary/5',
            )}
            onClick={(e) => { if (!previewMode) { e.stopPropagation(); setSelectedElement({ type: 'group', id: group.id }) } }}
          >
            {/* Group title — matches FormView style */}
            {group.string && (
              <>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  {group.collapsible && <ChevronDown className="h-3 w-3 inline mr-1" />}
                  {group.string}
                </h3>
                <Separator className="mb-4" />
              </>
            )}

            {/* Field grid — matches FormView grid */}
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className={`grid grid-cols-1 ${cols === 2 ? 'md:grid-cols-2' : cols === 3 ? 'md:grid-cols-3' : cols === 4 ? 'md:grid-cols-4' : ''} gap-x-6 gap-y-4 mb-6 min-h-[40px]`}
            >
              {group.fields.map((field, idx) => {
                const def = getEffectiveFieldDef(field.fieldName)
                const isFieldSelected = selectedElement?.type === 'field' && selectedElement.id === field.id
                const isFullWidth = def?.colspan === 2 || def?.type === 'one2many'

                // In preview mode, skip hidden fields
                if (previewMode && def?.hidden) return null

                return (
                  // @ts-expect-error key is valid React prop
                  <Draggable draggableId={field.id} index={idx} key={field.id} isDragDisabled={previewMode}>
                    {(dragProvided, dragSnapshot) => (
                      <div
                        ref={dragProvided.innerRef}
                        {...dragProvided.draggableProps}
                        className={cn(
                          'relative rounded-md transition-all',
                          isFullWidth && 'md:col-span-2',
                          !previewMode && 'group/field p-1',
                          !previewMode && isFieldSelected ? 'ring-2 ring-primary bg-primary/5' : !previewMode && 'hover:bg-muted/50',
                          dragSnapshot.isDragging && 'shadow-lg z-50 bg-background',
                        )}
                        onClick={(e) => { if (!previewMode) { e.stopPropagation(); setSelectedElement({ type: 'field', id: field.id }) } }}
                        onDoubleClick={() => { if (!previewMode) startInlineEdit(field.id) }}
                      >
                        {/* Drag handle overlay */}
                        {!previewMode && (
                          <div
                            {...dragProvided.dragHandleProps}
                            className="absolute -left-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/field:opacity-100 transition-opacity cursor-grab z-10"
                          >
                            <GripVertical className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}

                        {/* Field indicators */}
                        {!previewMode && (
                          <div className="absolute -right-1 -top-1 flex gap-0.5 opacity-0 group-hover/field:opacity-100 transition-opacity z-10">
                            {def?.required && (
                              <span className="bg-red-500 text-white rounded-full p-0.5" title="Required">
                                <Asterisk className="h-2.5 w-2.5" />
                              </span>
                            )}
                            {def?.hidden && (
                              <span className="bg-muted-foreground text-white rounded-full p-0.5" title="Hidden">
                                <EyeOff className="h-2.5 w-2.5" />
                              </span>
                            )}
                            <button
                              className="bg-destructive text-destructive-foreground rounded-full p-0.5"
                              onClick={(e) => { e.stopPropagation(); removeField(field.id) }}
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        )}

                        {/* Inline label editing */}
                        {editingLabel === field.id ? (
                          <div className="space-y-1.5">
                            <Input
                              ref={labelInputRef}
                              defaultValue={def?.string || field.fieldName}
                              className="h-7 text-sm font-medium"
                              onBlur={(e) => finishInlineEdit(field.id, field.fieldName, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') finishInlineEdit(field.id, field.fieldName, (e.target as HTMLInputElement).value)
                                if (e.key === 'Escape') setEditingLabel(null)
                              }}
                            />
                            <Input disabled placeholder={field.fieldName} className="bg-muted/50" />
                          </div>
                        ) : (
                          <div className={cn(!previewMode && 'pointer-events-none')}>
                            {renderFieldPreview(field.fieldName, fieldDefs[field.fieldName])}
                          </div>
                        )}
                      </div>
                    )}
                  </Draggable>
                )
              })}
              {provided.placeholder}
              {group.fields.length === 0 && !snapshot.isDraggingOver && !previewMode && (
                <div className="md:col-span-2 flex items-center justify-center py-6 border-2 border-dashed border-muted-foreground/20 rounded-md">
                  <p className="text-xs text-muted-foreground">Drop fields here</p>
                </div>
              )}
            </div>
          </div>
        )}
      </Droppable>
    )
  }

  const renderDesignerGroups = (groups: LayoutGroup[]) => {
    return groups.map((group) => (
      <React.Fragment key={group.id}>
        {renderDesignerGroup(group)}
      </React.Fragment>
    ))
  }

  // ── Model selector (no target) ──
  if (!targetModel) {
    return (
      <div className="flex flex-col h-full">
        <MakerToolbar title="Form Designer" />
        <div className="flex-1 flex items-center justify-center">
          <Card className="max-w-md">
            <CardContent className="p-6 text-center space-y-4">
              <Layout className="h-10 w-10 mx-auto text-muted-foreground" />
              <h3 className="font-semibold">Select a Model</h3>
              <p className="text-sm text-muted-foreground">Choose a model to customize its form layout.</p>
              <Select onValueChange={(v) => setTargetModel(v)}>
                <SelectTrigger><SelectValue placeholder="Choose model..." /></SelectTrigger>
                <SelectContent>
                  {registeredModels.map((m) => (
                    <SelectItem key={m.tableName} value={m.tableName}>{m.className} ({m.tableName})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // ── Main layout ──
  return (
    <div className="flex flex-col h-full">
      <MakerToolbar
        title={`Form: ${resolveModelName()}`}
        onSave={handleSave}
        saving={saving}
        onPreview={() => setPreviewMode(!previewMode)}
      />

      {/* Preview mode banner */}
      {previewMode && (
        <div className="bg-blue-50 dark:bg-blue-950 border-b border-blue-200 dark:border-blue-800 px-4 py-1.5 flex items-center justify-between">
          <span className="text-xs text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5" />
            Preview Mode — seeing the form as users will
          </span>
          <Button variant="ghost" size="sm" className="h-6 text-xs text-blue-700" onClick={() => setPreviewMode(false)}>
            Exit Preview
          </Button>
        </div>
      )}

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Field Palette (hidden in preview) */}
          {!previewMode && (
            <div className="w-[240px] border-r flex flex-col bg-muted/20">
              <div className="p-3 border-b space-y-2">
                <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Fields</h4>
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={paletteSearch}
                    onChange={(e) => setPaletteSearch(e.target.value)}
                    placeholder="Search fields..."
                    className="h-7 pl-7 text-xs"
                  />
                </div>
                {/* Category filter */}
                <Select value={paletteCategory} onValueChange={setPaletteCategory}>
                  <SelectTrigger className="h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    {Object.keys(FIELD_CATEGORIES).map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ScrollArea className="flex-1">
                <Droppable droppableId="palette" type="field">
                  {(provided) => (
                    <div ref={provided.innerRef} {...provided.droppableProps} className="p-2 space-y-1">
                      {filteredPaletteFields.map((fieldName, idx) => {
                        const def = fieldDefs[fieldName]
                        return (
                          <Draggable key={fieldName} draggableId={`palette-${fieldName}`} index={idx}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={cn(
                                  'px-2 py-1.5 rounded-md text-xs flex items-center gap-2 border bg-background cursor-grab hover:bg-muted/50 transition-colors',
                                  snapshot.isDragging && 'shadow-lg ring-2 ring-primary'
                                )}
                              >
                                <span className="text-sm w-5 text-center shrink-0">{getFieldIcon(def?.type || 'string')}</span>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium truncate">{def?.string || fieldName}</p>
                                  <p className="text-[10px] text-muted-foreground font-mono">{fieldName}</p>
                                </div>
                                <Badge variant="outline" className="text-[9px] shrink-0 px-1">
                                  {def?.type || '?'}
                                </Badge>
                              </div>
                            )}
                          </Draggable>
                        )
                      })}
                      {provided.placeholder}
                      {filteredPaletteFields.length === 0 && (
                        <p className="text-xs text-muted-foreground text-center py-4">
                          {availableFields.length === 0 ? 'All fields placed' : 'No matching fields'}
                        </p>
                      )}
                    </div>
                  )}
                </Droppable>
              </ScrollArea>
              <div className="p-2 border-t">
                <p className="text-[10px] text-muted-foreground text-center">
                  {availableFields.length} unused · {getAllFieldNames().length} placed
                </p>
              </div>
            </div>
          )}

          {/* Center: Canvas — mirrors FormView layout exactly */}
          <div className="flex-1 overflow-y-auto p-6 bg-muted/5" onClick={() => setSelectedElement(null)}>
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground">Loading view...</p>
              </div>
            ) : (
              <div className="max-w-4xl mx-auto space-y-4">
                {/* Header groups — Card wrapping, same as FormView */}
                {layout.header.length > 0 && (
                  <Card className="mb-4">
                    <CardContent className="pt-6">
                      {renderDesignerGroups(layout.header)}
                      {!previewMode && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full mt-2 text-xs text-muted-foreground border border-dashed"
                          onClick={(e) => { e.stopPropagation(); addGroup('header') }}
                        >
                          <Plus className="h-3 w-3 mr-1" /> Add Section Break
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Tabbed sections — Card + ShadCN Tabs, same as FormView */}
                {layout.tabs.length > 0 && (
                  <Card>
                    <CardContent className="pt-6">
                      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <div className="flex items-center gap-2 mb-4">
                          {previewMode ? (
                            <TabsList className="flex-wrap">
                              {layout.tabs.map((tab) => (
                                <TabsTrigger key={tab.id} value={tab.id}>{tab.name || 'Untitled'}</TabsTrigger>
                              ))}
                            </TabsList>
                          ) : (
                            <Droppable droppableId="tabs-list" type="tab" direction="horizontal">
                              {(provided) => (
                                <TabsList
                                  ref={provided.innerRef}
                                  {...provided.droppableProps}
                                  className="flex-wrap"
                                >
                                  {layout.tabs.map((tab, tabIdx) => (
                                    <Draggable key={tab.id} draggableId={tab.id} index={tabIdx}>
                                      {(dragProvided) => (
                                        <div
                                          ref={dragProvided.innerRef}
                                          {...dragProvided.draggableProps}
                                          {...dragProvided.dragHandleProps}
                                          className="relative group/tab"
                                        >
                                          <TabsTrigger
                                            value={tab.id}
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              setSelectedElement({ type: 'tab', id: tab.id })
                                            }}
                                            className={cn(
                                              selectedElement?.type === 'tab' && selectedElement.id === tab.id && 'ring-2 ring-primary'
                                            )}
                                          >
                                            {tab.name || 'Untitled'}
                                          </TabsTrigger>
                                          {layout.tabs.length > 1 && (
                                            <button
                                              className="absolute -right-1 -top-1 opacity-0 group-hover/tab:opacity-100 bg-destructive text-destructive-foreground rounded-full p-0.5 z-10"
                                              onClick={(e) => { e.stopPropagation(); removeTab(tab.id) }}
                                            >
                                              <X className="h-2.5 w-2.5" />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </Draggable>
                                  ))}
                                  {provided.placeholder}
                                </TabsList>
                              )}
                            </Droppable>
                          )}
                          {!previewMode && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs"
                              onClick={(e) => { e.stopPropagation(); addTab() }}
                            >
                              <Plus className="h-3 w-3 mr-1" /> Tab
                            </Button>
                          )}
                        </div>

                        {layout.tabs.map((tab) => (
                          <TabsContent key={tab.id} value={tab.id}>
                            {renderDesignerGroups(tab.groups)}
                            {!previewMode && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-full mt-2 text-xs text-muted-foreground border border-dashed"
                                onClick={(e) => { e.stopPropagation(); addGroup('tab', tab.id) }}
                              >
                                <Plus className="h-3 w-3 mr-1" /> Add Section Break
                              </Button>
                            )}
                          </TabsContent>
                        ))}
                      </Tabs>
                    </CardContent>
                  </Card>
                )}

                {/* Footer groups */}
                {layout.footer.length > 0 && (
                  <Card className="mt-4">
                    <CardContent className="pt-6">
                      {renderDesignerGroups(layout.footer)}
                    </CardContent>
                  </Card>
                )}

                {/* Add footer section button */}
                {!previewMode && layout.footer.length === 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs text-muted-foreground border border-dashed"
                    onClick={(e) => { e.stopPropagation(); addGroup('footer') }}
                  >
                    <Plus className="h-3 w-3 mr-1" /> Add Footer Section
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Right: Properties (hidden in preview) */}
          {!previewMode && (
            <div className="w-[280px] border-l bg-muted/20 flex flex-col">
              <div className="p-3 border-b">
                <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Properties</h4>
              </div>
              {renderProperties()}
            </div>
          )}
        </div>
      </DragDropContext>
    </div>
  )
}
