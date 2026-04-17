import React, { useState, useEffect, useMemo } from 'react'
import {
  Plus, Pencil, Trash2, RefreshCw, Component, Code2, Eye, EyeOff,
  Layers, Puzzle, ArrowRightLeft, Copy,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerToolbar } from './MakerToolbar'
import { toast } from 'sonner'
import { ComponentKeys } from '@/core/ComponentRegistry'

// ── Types ──────────────────────────────────────────────────────

type ComponentMode = 'slot' | 'override' | 'extend'

type TemplateType =
  | 'html_block'
  | 'action_buttons'
  | 'info_banner'
  | 'metric_card'
  | 'link_list'
  | 'iframe_embed'
  | 'script'

interface ComponentConfig {
  id?: string
  name: string
  key: string            // ComponentRegistry key (e.g., 'slot.form.before')
  mode: ComponentMode    // slot, override, extend
  scope?: string         // model scope (e.g., 'crm_leads')
  template: TemplateType
  config: Record<string, any>  // template-specific config
  priority: number
  enabled: boolean
  description?: string
}

// ── Template definitions ───────────────────────────────────────

const TEMPLATES: Array<{
  id: TemplateType
  name: string
  description: string
  icon: React.ElementType
  modes: ComponentMode[]
  defaultConfig: Record<string, any>
}> = [
  {
    id: 'html_block',
    name: 'HTML / Content Block',
    description: 'Render custom HTML or text content',
    icon: Code2,
    modes: ['slot'],
    defaultConfig: { content: '<div class="p-4 bg-muted rounded-lg">Your content here</div>' },
  },
  {
    id: 'action_buttons',
    name: 'Action Buttons',
    description: 'Add custom action buttons to toolbars or headers',
    icon: Puzzle,
    modes: ['slot'],
    defaultConfig: {
      buttons: [
        { label: 'Custom Action', variant: 'outline', action: 'alert', actionConfig: { message: 'Button clicked!' } },
      ],
    },
  },
  {
    id: 'info_banner',
    name: 'Info Banner',
    description: 'Display an info/warning/success banner',
    icon: Layers,
    modes: ['slot'],
    defaultConfig: { text: 'Important information here', variant: 'info', dismissible: true },
  },
  {
    id: 'metric_card',
    name: 'Metric Card',
    description: 'Display a metric with label and value from API',
    icon: Component,
    modes: ['slot'],
    defaultConfig: { label: 'Total Records', endpoint: '/api/data/{model}?limit=0', valueKey: 'total', format: 'number' },
  },
  {
    id: 'link_list',
    name: 'Link List',
    description: 'List of navigable links or quick actions',
    icon: ArrowRightLeft,
    modes: ['slot'],
    defaultConfig: {
      title: 'Quick Links',
      links: [
        { label: 'Link 1', url: '#', icon: 'external-link' },
      ],
    },
  },
  {
    id: 'iframe_embed',
    name: 'Embed (iFrame)',
    description: 'Embed an external page or widget',
    icon: Layers,
    modes: ['slot', 'override'],
    defaultConfig: { url: '', height: '400px', sandbox: 'allow-scripts allow-same-origin' },
  },
  {
    id: 'script',
    name: 'Script Component',
    description: 'Advanced: write custom render logic (for developers)',
    icon: Code2,
    modes: ['slot', 'override', 'extend'],
    defaultConfig: {
      renderCode: `// props: { model, token, record, ...slotProps }
// Return a React element string (evaluated at runtime)
return '<div className="p-2 text-sm">Custom component for ' + (props.model || 'all') + '</div>'`,
    },
  },
]

// ── Slot/Key options ───────────────────────────────────────────

const SLOT_OPTIONS = [
  { value: ComponentKeys.SLOT_HEADER_ACTIONS, label: 'Header Actions' },
  { value: ComponentKeys.SLOT_FORM_HEADER, label: 'Form Header' },
  { value: ComponentKeys.SLOT_FORM_ACTIONS, label: 'Form Actions' },
  { value: ComponentKeys.SLOT_FORM_SIDEBAR, label: 'Form Sidebar' },
  { value: ComponentKeys.SLOT_FORM_FOOTER, label: 'Form Footer' },
  { value: 'slot.form.before', label: 'Before Form' },
  { value: 'slot.form.after', label: 'After Form' },
  { value: ComponentKeys.SLOT_FORM_TABS_BEFORE, label: 'Before Form Tabs' },
  { value: ComponentKeys.SLOT_FORM_TABS_AFTER, label: 'After Form Tabs' },
  { value: ComponentKeys.SLOT_LIST_TOOLBAR, label: 'List Toolbar' },
  { value: ComponentKeys.SLOT_LIST_BULK_ACTIONS, label: 'List Bulk Actions' },
  { value: ComponentKeys.SLOT_LIST_ROW_ACTIONS, label: 'List Row Actions' },
  { value: ComponentKeys.SLOT_SIDEBAR_TOP, label: 'Sidebar Top' },
  { value: ComponentKeys.SLOT_SIDEBAR_BOTTOM, label: 'Sidebar Bottom' },
  { value: 'slot.view.toolbar', label: 'View Toolbar' },
]

const OVERRIDE_OPTIONS = [
  { value: ComponentKeys.VIEW_LIST, label: 'List View' },
  { value: ComponentKeys.VIEW_FORM, label: 'Form View' },
  { value: ComponentKeys.VIEW_KANBAN, label: 'Kanban View' },
  { value: ComponentKeys.VIEW_CALENDAR, label: 'Calendar View' },
  { value: ComponentKeys.VIEW_DASHBOARD, label: 'Dashboard View' },
  { value: ComponentKeys.LAYOUT_HEADER, label: 'Layout Header' },
  { value: ComponentKeys.LAYOUT_SIDEBAR, label: 'Layout Sidebar' },
  { value: ComponentKeys.LAYOUT_FOOTER, label: 'Layout Footer' },
]

// ── Component ──────────────────────────────────────────────────

interface ComponentDesignerProps {
  token: string
}

export function ComponentDesigner({ token }: ComponentDesignerProps) {
  const registeredModels = useMakerStore((s) => s.registeredModels)
  const [components, setComponents] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [dialog, setDialog] = useState(false)
  const [current, setCurrent] = useState<ComponentConfig | null>(null)
  const [saving, setSaving] = useState(false)
  const [configTab, setConfigTab] = useState('general')

  const loadComponents = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/maker/components', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) setComponents(data.data || [])
    } catch {
      toast.error('Failed to load components')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadComponents()
  }, [])

  // Parse stored format to ComponentConfig
  const parseComponent = (raw: any): ComponentConfig => {
    const ops = raw.operations || {}
    return {
      id: raw.id,
      name: ops.name || raw.description || 'Untitled',
      key: raw.targetRef || '',
      mode: ops.mode || 'slot',
      scope: raw.model || undefined,
      template: ops.template || 'html_block',
      config: ops.config || {},
      priority: raw.sequence || 10,
      enabled: ops.enabled !== false,
      description: raw.description || '',
    }
  }

  // Convert ComponentConfig to storage format
  const toStorageFormat = (comp: ComponentConfig) => ({
    targetRef: comp.key,
    model: comp.scope || null,
    description: comp.name,
    sequence: comp.priority,
    operations: {
      name: comp.name,
      mode: comp.mode,
      template: comp.template,
      config: comp.config,
      enabled: comp.enabled,
    },
    metadata: {},
  })

  const parsedComponents = useMemo(() => components.map(parseComponent), [components])

  const handleSave = async () => {
    if (!current || !current.name || !current.key) {
      toast.error('Name and target key are required')
      return
    }
    setSaving(true)
    try {
      const isNew = !current.id
      const url = isNew ? '/api/maker/components' : `/api/maker/components/${current.id}`
      const method = isNew ? 'POST' : 'PUT'
      const payload = toStorageFormat(current)

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (data.success) {
        toast.success(isNew ? 'Component created' : 'Component updated')
        setDialog(false)
        setCurrent(null)
        loadComponents()
      } else {
        toast.error(data.error || 'Failed to save')
      }
    } catch {
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/maker/components/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Component removed')
        loadComponents()
      }
    } catch {
      toast.error('Failed to delete')
    }
  }

  const handleToggle = async (comp: ComponentConfig) => {
    if (!comp.id) return
    const raw = components.find((c) => c.id === comp.id)
    if (!raw) return
    const updated = { ...comp, enabled: !comp.enabled }
    const payload = toStorageFormat(updated)
    try {
      await fetch(`/api/maker/components/${comp.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      })
      loadComponents()
    } catch {
      toast.error('Failed to update')
    }
  }

  const handleDuplicate = (comp: ComponentConfig) => {
    setCurrent({
      ...comp,
      id: undefined,
      name: `${comp.name} (Copy)`,
    })
    setConfigTab('general')
    setDialog(true)
  }

  const openNew = () => {
    setCurrent({
      name: '',
      key: 'slot.form.before',
      mode: 'slot',
      template: 'html_block',
      config: { ...TEMPLATES[0].defaultConfig },
      priority: 10,
      enabled: true,
    })
    setConfigTab('general')
    setDialog(true)
  }

  const openEdit = (comp: ComponentConfig) => {
    setCurrent({ ...comp })
    setConfigTab('general')
    setDialog(true)
  }

  const selectedTemplate = current ? TEMPLATES.find((t) => t.id === current.template) : null
  const keyOptions = current?.mode === 'slot' ? SLOT_OPTIONS
    : current?.mode === 'override' ? OVERRIDE_OPTIONS
    : [...SLOT_OPTIONS, ...OVERRIDE_OPTIONS]

  // ── Template config editors ──────────────────────────────────

  const renderTemplateConfig = () => {
    if (!current) return null

    switch (current.template) {
      case 'html_block':
        return (
          <div className="space-y-3">
            <div>
              <Label>HTML Content</Label>
              <Textarea
                value={current.config.content || ''}
                onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, content: e.target.value } } : p)}
                rows={8}
                className="font-mono text-xs"
                placeholder="<div>Your HTML here</div>"
              />
            </div>
          </div>
        )

      case 'action_buttons':
        return (
          <div className="space-y-3">
            <Label>Buttons</Label>
            {(current.config.buttons || []).map((btn: any, idx: number) => (
              <div key={idx} className="grid grid-cols-3 gap-2 p-3 bg-muted/50 rounded-lg">
                <div>
                  <Label className="text-xs">Label</Label>
                  <Input
                    value={btn.label || ''}
                    onChange={(e) => {
                      const buttons = [...(current.config.buttons || [])]
                      buttons[idx] = { ...buttons[idx], label: e.target.value }
                      setCurrent((p) => p ? { ...p, config: { ...p.config, buttons } } : p)
                    }}
                  />
                </div>
                <div>
                  <Label className="text-xs">Variant</Label>
                  <Select
                    value={btn.variant || 'outline'}
                    onValueChange={(v) => {
                      const buttons = [...(current.config.buttons || [])]
                      buttons[idx] = { ...buttons[idx], variant: v }
                      setCurrent((p) => p ? { ...p, config: { ...p.config, buttons } } : p)
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Primary</SelectItem>
                      <SelectItem value="secondary">Secondary</SelectItem>
                      <SelectItem value="outline">Outline</SelectItem>
                      <SelectItem value="ghost">Ghost</SelectItem>
                      <SelectItem value="destructive">Destructive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => {
                      const buttons = (current.config.buttons || []).filter((_: any, i: number) => i !== idx)
                      setCurrent((p) => p ? { ...p, config: { ...p.config, buttons } } : p)
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
                <div className="col-span-2">
                  <Label className="text-xs">Action Type</Label>
                  <Select
                    value={btn.action || 'alert'}
                    onValueChange={(v) => {
                      const buttons = [...(current.config.buttons || [])]
                      buttons[idx] = { ...buttons[idx], action: v }
                      setCurrent((p) => p ? { ...p, config: { ...p.config, buttons } } : p)
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="alert">Show Alert</SelectItem>
                      <SelectItem value="navigate">Navigate</SelectItem>
                      <SelectItem value="api_call">API Call</SelectItem>
                      <SelectItem value="open_url">Open URL</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Config</Label>
                  <Input
                    value={typeof btn.actionConfig === 'object' ? JSON.stringify(btn.actionConfig) : btn.actionConfig || ''}
                    onChange={(e) => {
                      const buttons = [...(current.config.buttons || [])]
                      try {
                        buttons[idx] = { ...buttons[idx], actionConfig: JSON.parse(e.target.value) }
                      } catch {
                        buttons[idx] = { ...buttons[idx], actionConfig: e.target.value }
                      }
                      setCurrent((p) => p ? { ...p, config: { ...p.config, buttons } } : p)
                    }}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const buttons = [...(current.config.buttons || []), { label: 'New Button', variant: 'outline', action: 'alert', actionConfig: {} }]
                setCurrent((p) => p ? { ...p, config: { ...p.config, buttons } } : p)
              }}
            >
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Button
            </Button>
          </div>
        )

      case 'info_banner':
        return (
          <div className="space-y-3">
            <div>
              <Label>Banner Text</Label>
              <Textarea
                value={current.config.text || ''}
                onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, text: e.target.value } } : p)}
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Variant</Label>
                <Select
                  value={current.config.variant || 'info'}
                  onValueChange={(v) => setCurrent((p) => p ? { ...p, config: { ...p.config, variant: v } } : p)}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="info">Info (Blue)</SelectItem>
                    <SelectItem value="warning">Warning (Yellow)</SelectItem>
                    <SelectItem value="success">Success (Green)</SelectItem>
                    <SelectItem value="destructive">Error (Red)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end gap-2">
                <Switch
                  checked={current.config.dismissible !== false}
                  onCheckedChange={(v) => setCurrent((p) => p ? { ...p, config: { ...p.config, dismissible: v } } : p)}
                />
                <Label className="text-sm">Dismissible</Label>
              </div>
            </div>
          </div>
        )

      case 'metric_card':
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Label</Label>
                <Input
                  value={current.config.label || ''}
                  onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, label: e.target.value } } : p)}
                />
              </div>
              <div>
                <Label>Format</Label>
                <Select
                  value={current.config.format || 'number'}
                  onValueChange={(v) => setCurrent((p) => p ? { ...p, config: { ...p.config, format: v } } : p)}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="number">Number</SelectItem>
                    <SelectItem value="currency">Currency</SelectItem>
                    <SelectItem value="percentage">Percentage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>API Endpoint</Label>
              <Input
                value={current.config.endpoint || ''}
                onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, endpoint: e.target.value } } : p)}
                placeholder="/api/data/{model}?limit=0"
                className="font-mono text-xs"
              />
              <p className="text-[10px] text-muted-foreground mt-0.5">Use {'{model}'} for current model name</p>
            </div>
            <div>
              <Label>Value Key (from JSON response)</Label>
              <Input
                value={current.config.valueKey || ''}
                onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, valueKey: e.target.value } } : p)}
                placeholder="total"
                className="font-mono text-xs"
              />
            </div>
          </div>
        )

      case 'link_list':
        return (
          <div className="space-y-3">
            <div>
              <Label>Title</Label>
              <Input
                value={current.config.title || ''}
                onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, title: e.target.value } } : p)}
              />
            </div>
            <Label>Links</Label>
            {(current.config.links || []).map((link: any, idx: number) => (
              <div key={idx} className="grid grid-cols-4 gap-2">
                <div className="col-span-2">
                  <Input
                    value={link.label || ''}
                    placeholder="Label"
                    onChange={(e) => {
                      const links = [...(current.config.links || [])]
                      links[idx] = { ...links[idx], label: e.target.value }
                      setCurrent((p) => p ? { ...p, config: { ...p.config, links } } : p)
                    }}
                  />
                </div>
                <div>
                  <Input
                    value={link.url || ''}
                    placeholder="URL"
                    className="font-mono text-xs"
                    onChange={(e) => {
                      const links = [...(current.config.links || [])]
                      links[idx] = { ...links[idx], url: e.target.value }
                      setCurrent((p) => p ? { ...p, config: { ...p.config, links } } : p)
                    }}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => {
                    const links = (current.config.links || []).filter((_: any, i: number) => i !== idx)
                    setCurrent((p) => p ? { ...p, config: { ...p.config, links } } : p)
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const links = [...(current.config.links || []), { label: '', url: '#' }]
                setCurrent((p) => p ? { ...p, config: { ...p.config, links } } : p)
              }}
            >
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Link
            </Button>
          </div>
        )

      case 'iframe_embed':
        return (
          <div className="space-y-3">
            <div>
              <Label>URL</Label>
              <Input
                value={current.config.url || ''}
                onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, url: e.target.value } } : p)}
                placeholder="https://..."
                className="font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Height</Label>
                <Input
                  value={current.config.height || '400px'}
                  onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, height: e.target.value } } : p)}
                />
              </div>
              <div>
                <Label>Sandbox</Label>
                <Input
                  value={current.config.sandbox || ''}
                  onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, sandbox: e.target.value } } : p)}
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>
        )

      case 'script':
        return (
          <div className="space-y-3">
            <div>
              <Label>Render Code</Label>
              <Textarea
                value={current.config.renderCode || ''}
                onChange={(e) => setCurrent((p) => p ? { ...p, config: { ...p.config, renderCode: e.target.value } } : p)}
                rows={12}
                className="font-mono text-xs"
                placeholder="// Available: props.model, props.token, props.record&#10;return '<div>Hello</div>'"
              />
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Write JS that returns an HTML string. Available variables: props (model, token, record, slotProps)
              </p>
            </div>
          </div>
        )

      default:
        return null
    }
  }

  // ── Render ───────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full">
      <MakerToolbar title="Components" />

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <p className="text-sm text-muted-foreground">
              Create custom UI components that inject into slots, override views, or extend existing components.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={loadComponents}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={openNew}>
            <Plus className="h-4 w-4 mr-1" />
            New Component
          </Button>
        </div>

        {/* Components list */}
        {parsedComponents.length === 0 && !loading ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Component className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm font-medium mb-1">No custom components yet</p>
              <p className="text-xs text-muted-foreground mb-4">
                Create components to inject custom UI into any part of the app
              </p>
              <Button size="sm" onClick={openNew}>
                <Plus className="h-4 w-4 mr-1" />
                Create Your First Component
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Template</TableHead>
                    <TableHead>Scope</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedComponents.map((comp) => {
                    const template = TEMPLATES.find((t) => t.id === comp.template)
                    return (
                      <TableRow key={comp.id} className={cn(!comp.enabled && 'opacity-50')}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{comp.name}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{comp.key}</code>
                        </TableCell>
                        <TableCell>
                          <Badge variant={
                            comp.mode === 'slot' ? 'default'
                              : comp.mode === 'override' ? 'destructive'
                              : 'secondary'
                          } className="text-xs">
                            {comp.mode}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs">{template?.name || comp.template}</span>
                        </TableCell>
                        <TableCell>
                          {comp.scope ? (
                            <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{comp.scope}</code>
                          ) : (
                            <span className="text-xs text-muted-foreground">Global</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">{comp.priority}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title={comp.enabled ? 'Disable' : 'Enable'}
                              onClick={() => handleToggle(comp)}
                            >
                              {comp.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title="Duplicate"
                              onClick={() => handleDuplicate(comp)}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => openEdit(comp)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => comp.id && handleDelete(comp.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Template gallery */}
        <div>
          <h3 className="text-sm font-medium mb-3">Available Templates</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {TEMPLATES.map((tmpl) => {
              const Icon = tmpl.icon
              return (
                <Card
                  key={tmpl.id}
                  className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => {
                    setCurrent({
                      name: '',
                      key: tmpl.modes.includes('slot') ? 'slot.form.before' : ComponentKeys.VIEW_LIST,
                      mode: tmpl.modes[0],
                      template: tmpl.id,
                      config: { ...tmpl.defaultConfig },
                      priority: 10,
                      enabled: true,
                    })
                    setConfigTab('general')
                    setDialog(true)
                  }}
                >
                  <CardContent className="p-3">
                    <div className="flex items-start gap-2">
                      <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs font-medium">{tmpl.name}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{tmpl.description}</p>
                        <div className="flex gap-1 mt-1">
                          {tmpl.modes.map((m) => (
                            <Badge key={m} variant="outline" className="text-[9px] px-1 py-0">{m}</Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      </div>

      {/* Edit / Create Dialog */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{current?.id ? 'Edit Component' : 'New Component'}</DialogTitle>
            <DialogDescription>
              {selectedTemplate ? `Template: ${selectedTemplate.name}` : 'Configure your custom component'}
            </DialogDescription>
          </DialogHeader>

          {current && (
            <Tabs value={configTab} onValueChange={setConfigTab}>
              <TabsList className="w-full">
                <TabsTrigger value="general" className="flex-1">General</TabsTrigger>
                <TabsTrigger value="config" className="flex-1">Configuration</TabsTrigger>
              </TabsList>

              <TabsContent value="general" className="space-y-4 mt-4">
                <div>
                  <Label>Component Name <span className="text-destructive">*</span></Label>
                  <Input
                    value={current.name}
                    onChange={(e) => setCurrent((p) => p ? { ...p, name: e.target.value } : p)}
                    placeholder="My Custom Component"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Mode</Label>
                    <Select
                      value={current.mode}
                      onValueChange={(v) => {
                        const mode = v as ComponentMode
                        const firstKey = mode === 'slot' ? SLOT_OPTIONS[0].value : OVERRIDE_OPTIONS[0].value
                        setCurrent((p) => p ? { ...p, mode, key: firstKey } : p)
                      }}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="slot">Slot (Inject)</SelectItem>
                        <SelectItem value="override">Override (Replace)</SelectItem>
                        <SelectItem value="extend">Extend (Wrap)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Target Key <span className="text-destructive">*</span></Label>
                    <Select
                      value={current.key}
                      onValueChange={(v) => setCurrent((p) => p ? { ...p, key: v } : p)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {keyOptions.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Scope (Model)</Label>
                    <Select
                      value={current.scope || '_global'}
                      onValueChange={(v) => setCurrent((p) => p ? { ...p, scope: v === '_global' ? undefined : v } : p)}
                    >
                      <SelectTrigger><SelectValue placeholder="Global" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_global">Global (All Models)</SelectItem>
                        {registeredModels.map((m) => (
                          <SelectItem key={m.tableName} value={m.tableName}>
                            {m.className} ({m.tableName})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Priority</Label>
                    <Input
                      type="number"
                      value={current.priority}
                      onChange={(e) => setCurrent((p) => p ? { ...p, priority: parseInt(e.target.value) || 10 } : p)}
                    />
                    <p className="text-[10px] text-muted-foreground mt-0.5">Lower = renders first</p>
                  </div>
                </div>

                <div>
                  <Label>Template</Label>
                  <Select
                    value={current.template}
                    onValueChange={(v) => {
                      const tmpl = TEMPLATES.find((t) => t.id === v)
                      setCurrent((p) => p ? {
                        ...p,
                        template: v as TemplateType,
                        config: tmpl ? { ...tmpl.defaultConfig } : {},
                      } : p)
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TEMPLATES.filter((t) => t.modes.includes(current.mode)).map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <Switch
                    checked={current.enabled}
                    onCheckedChange={(v) => setCurrent((p) => p ? { ...p, enabled: v } : p)}
                  />
                  <Label className="text-sm">Enabled</Label>
                </div>
              </TabsContent>

              <TabsContent value="config" className="mt-4">
                {renderTemplateConfig()}
              </TabsContent>
            </Tabs>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
