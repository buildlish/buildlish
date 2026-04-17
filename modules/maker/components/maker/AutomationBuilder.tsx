import React, { useState, useEffect } from 'react'
import { Plus, Trash2, Zap, Play, ArrowDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerToolbar } from './MakerToolbar'
import { toast } from 'sonner'

const TRIGGERS = [
  { value: 'on_create', label: 'On Create' },
  { value: 'on_update', label: 'On Update' },
  { value: 'on_delete', label: 'On Delete' },
  { value: 'on_field_change', label: 'On Field Change' },
  { value: 'on_time', label: 'On Schedule' },
]

const ACTION_TYPES = [
  { value: 'update_field', label: 'Update Field' },
  { value: 'create_record', label: 'Create Record' },
  { value: 'send_notification', label: 'Send Notification' },
  { value: 'webhook', label: 'Webhook Call' },
  { value: 'execute_action', label: 'Execute Server Action' },
]

interface ActionDef {
  type: string
  field?: string
  value?: string
  model?: string
  data?: Record<string, any>
  template?: string
  recipients?: string
  url?: string
  method?: string
  body?: string
}

interface AutomationDef {
  id?: string
  name: string
  model: string
  trigger: string
  triggerFields: string[]
  conditionDomain: any[]
  actions: ActionDef[]
  cronExpression: string
  isActive: boolean
  sequence: number
}

const emptyAutomation = (): AutomationDef => ({
  name: '',
  model: '',
  trigger: 'on_create',
  triggerFields: [],
  conditionDomain: [],
  actions: [],
  cronExpression: '',
  isActive: true,
  sequence: 10,
})

interface AutomationBuilderProps {
  token: string
}

export function AutomationBuilder({ token }: AutomationBuilderProps) {
  const registeredModels = useMakerStore((s) => s.registeredModels)
  const [automations, setAutomations] = useState<any[]>([])
  const [current, setCurrent] = useState<AutomationDef | null>(null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadAutomations()
  }, [])

  const loadAutomations = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/maker/automations', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) setAutomations(data.data || [])
    } catch {
      toast.error('Failed to load automations')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!current || !current.name || !current.model) {
      toast.error('Name and Model are required')
      return
    }
    setSaving(true)
    try {
      const isNew = !current.id
      const url = isNew ? '/api/maker/automations' : `/api/maker/automations/${current.id}`
      const method = isNew ? 'POST' : 'PUT'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(current),
      })
      const data = await res.json()
      if (data.success) {
        toast.success(isNew ? 'Automation created' : 'Automation updated')
        setCurrent(null)
        loadAutomations()
      } else {
        toast.error(data.error || 'Failed to save')
      }
    } catch {
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const addAction = () => {
    if (!current) return
    setCurrent((p) => p ? { ...p, actions: [...p.actions, { type: 'update_field' }] } : p)
  }

  const updateAction = (idx: number, updates: Partial<ActionDef>) => {
    if (!current) return
    setCurrent((p) => p ? {
      ...p,
      actions: p.actions.map((a, i) => i === idx ? { ...a, ...updates } : a),
    } : p)
  }

  const removeAction = (idx: number) => {
    if (!current) return
    setCurrent((p) => p ? { ...p, actions: p.actions.filter((_, i) => i !== idx) } : p)
  }

  // List view
  if (!current) {
    return (
      <div className="flex flex-col h-full">
        <MakerToolbar title="Automations" />
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Automations</h2>
            <Button size="sm" onClick={() => setCurrent(emptyAutomation())}>
              <Plus className="h-4 w-4 mr-1" />
              New Automation
            </Button>
          </div>
          <div className="space-y-2">
            {automations.map((a) => (
              <Card key={a.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setCurrent(a)}>
                <CardContent className="flex items-center gap-3 p-4">
                  <Zap className={`h-5 w-5 ${a.isActive ? 'text-yellow-500' : 'text-muted-foreground'}`} />
                  <div className="flex-1">
                    <p className="font-medium text-sm">{a.name}</p>
                    <p className="text-xs text-muted-foreground">{a.model} / {a.trigger}</p>
                  </div>
                  <Badge variant={a.isActive ? 'default' : 'secondary'}>{a.isActive ? 'Active' : 'Inactive'}</Badge>
                  <span className="text-xs text-muted-foreground">{a.actions?.length || 0} action(s)</span>
                </CardContent>
              </Card>
            ))}
            {automations.length === 0 && !loading && (
              <p className="text-center text-muted-foreground py-8">No automations yet.</p>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Editor view
  return (
    <div className="flex flex-col h-full">
      <MakerToolbar
        title={current.id ? `Edit: ${current.name}` : 'New Automation'}
        onSave={handleSave}
        saving={saving}
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setCurrent(null)}>
          &larr; Back to Automations
        </Button>

        {/* Trigger Section */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Zap className="h-4 w-4" />
              WHEN (Trigger)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Name</Label>
                <Input value={current.name} onChange={(e) => setCurrent((p) => p ? { ...p, name: e.target.value } : p)} />
              </div>
              <div>
                <Label>Model</Label>
                <Select value={current.model} onValueChange={(v) => setCurrent((p) => p ? { ...p, model: v } : p)}>
                  <SelectTrigger><SelectValue placeholder="Select model..." /></SelectTrigger>
                  <SelectContent>
                    {registeredModels.map((m) => (
                      <SelectItem key={m.tableName} value={m.tableName}>{m.className}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Trigger</Label>
                <Select value={current.trigger} onValueChange={(v) => setCurrent((p) => p ? { ...p, trigger: v } : p)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TRIGGERS.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {current.trigger === 'on_field_change' && (
              <div>
                <Label>Watch Fields (comma-separated)</Label>
                <Input
                  value={current.triggerFields.join(', ')}
                  onChange={(e) => setCurrent((p) => p ? { ...p, triggerFields: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) } : p)}
                />
              </div>
            )}

            {current.trigger === 'on_time' && (
              <div>
                <Label>Cron Expression</Label>
                <Input
                  value={current.cronExpression}
                  onChange={(e) => setCurrent((p) => p ? { ...p, cronExpression: e.target.value } : p)}
                  placeholder="e.g., 0 9 * * 1 (every Monday at 9am)"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <Switch
                checked={current.isActive}
                onCheckedChange={(v) => setCurrent((p) => p ? { ...p, isActive: v } : p)}
              />
              <Label>Active</Label>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-center">
          <ArrowDown className="h-5 w-5 text-muted-foreground" />
        </div>

        {/* Actions Section */}
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Play className="h-4 w-4" />
              THEN (Actions)
            </CardTitle>
            <Button variant="outline" size="sm" onClick={addAction}>
              <Plus className="h-4 w-4 mr-1" />
              Add Action
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {current.actions.map((action, idx) => (
              <div key={idx} className="border rounded-md p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant="outline">{idx + 1}</Badge>
                  <div className="flex items-center gap-2">
                    <Select value={action.type} onValueChange={(v) => updateAction(idx, { type: v })}>
                      <SelectTrigger className="w-48 h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ACTION_TYPES.map((t) => (
                          <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeAction(idx)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>

                {action.type === 'update_field' && (
                  <div className="grid grid-cols-2 gap-2">
                    <Input placeholder="Field name" value={action.field || ''} onChange={(e) => updateAction(idx, { field: e.target.value })} />
                    <Input placeholder="Value" value={action.value || ''} onChange={(e) => updateAction(idx, { value: e.target.value })} />
                  </div>
                )}

                {action.type === 'create_record' && (
                  <div className="space-y-2">
                    <Input placeholder="Target model" value={action.model || ''} onChange={(e) => updateAction(idx, { model: e.target.value })} />
                    <Textarea placeholder='Data as JSON: {"field": "value"}' value={JSON.stringify(action.data || {})} onChange={(e) => {
                      try { updateAction(idx, { data: JSON.parse(e.target.value) }) } catch {}
                    }} rows={2} />
                  </div>
                )}

                {action.type === 'send_notification' && (
                  <div className="grid grid-cols-2 gap-2">
                    <Input placeholder="Template" value={action.template || ''} onChange={(e) => updateAction(idx, { template: e.target.value })} />
                    <Input placeholder="Recipients (comma-sep)" value={action.recipients || ''} onChange={(e) => updateAction(idx, { recipients: e.target.value })} />
                  </div>
                )}

                {action.type === 'webhook' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-4 gap-2">
                      <Select value={action.method || 'POST'} onValueChange={(v) => updateAction(idx, { method: v })}>
                        <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="GET">GET</SelectItem>
                          <SelectItem value="POST">POST</SelectItem>
                          <SelectItem value="PUT">PUT</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input className="col-span-3" placeholder="URL" value={action.url || ''} onChange={(e) => updateAction(idx, { url: e.target.value })} />
                    </div>
                    <Textarea placeholder="Body (JSON)" value={action.body || ''} onChange={(e) => updateAction(idx, { body: e.target.value })} rows={2} />
                  </div>
                )}

                {action.type === 'execute_action' && (
                  <div className="grid grid-cols-2 gap-2">
                    <Input placeholder="Model" value={action.model || ''} onChange={(e) => updateAction(idx, { model: e.target.value })} />
                    <Input placeholder="Action method" value={action.field || ''} onChange={(e) => updateAction(idx, { field: e.target.value })} />
                  </div>
                )}
              </div>
            ))}
            {current.actions.length === 0 && (
              <p className="text-center text-muted-foreground py-4 text-sm">No actions yet. Click "Add Action" above.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
