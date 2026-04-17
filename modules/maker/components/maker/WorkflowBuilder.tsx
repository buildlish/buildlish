import React, { useState, useEffect } from 'react'
import { Plus, Trash2, ArrowRight, Circle, CheckCircle2, XCircle, GitBranch } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { MultiSelect, type MultiSelectOption } from '@/components/ui/multi-select'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerToolbar } from './MakerToolbar'
import { toast } from 'sonner'

interface WorkflowState {
  name: string
  label: string
  color: string
  terminal: boolean
}

interface WorkflowTransition {
  from: string
  to: string
  label: string
  groups: string[]
  guard: string
}

interface WorkflowDef {
  field: string
  states: WorkflowState[]
  transitions: WorkflowTransition[]
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#6366f1', '#ec4899', '#14b8a6']

interface WorkflowBuilderProps {
  token: string
}

export function WorkflowBuilder({ token }: WorkflowBuilderProps) {
  const currentModel = useMakerStore((s) => s.currentModel)
  const setCurrentModel = useMakerStore((s) => s.setCurrentModel)
  const setDirty = useMakerStore((s) => s.setDirty)

  const [workflow, setWorkflow] = useState<WorkflowDef>({
    field: 'status',
    states: [
      { name: 'draft', label: 'Draft', color: '#3b82f6', terminal: false },
    ],
    transitions: [],
  })

  const [transitionDialog, setTransitionDialog] = useState(false)
  const [newTransition, setNewTransition] = useState<WorkflowTransition>({
    from: '', to: '', label: '', groups: [], guard: '',
  })
  const [saving, setSaving] = useState(false)

  // Fetch groups from model
  const [groupOptions, setGroupOptions] = useState<MultiSelectOption[]>([])
  useEffect(() => {
    if (!token) return
    fetch('/api/v1/groups?limit=500&sort=name', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then((json) => {
        const rows = json.data ?? json.rows ?? []
        setGroupOptions(rows.map((g: any) => ({ value: g.code ?? g.name, label: g.name })))
      })
      .catch(() => {})
  }, [token])

  // Load existing workflow from current model
  useEffect(() => {
    if (currentModel?.workflow) {
      setWorkflow(currentModel.workflow)
    }
  }, [currentModel?.id])

  if (!currentModel) {
    return (
      <div className="flex flex-col h-full">
        <MakerToolbar title="Workflow Builder" />
        <div className="flex-1 flex items-center justify-center">
          <Card className="max-w-md">
            <CardContent className="p-6 text-center space-y-4">
              <GitBranch className="h-10 w-10 mx-auto text-muted-foreground" />
              <h3 className="font-semibold">Select a Maker Model</h3>
              <p className="text-sm text-muted-foreground">Open a model from the sidebar to design its workflow state machine.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const addState = () => {
    const idx = workflow.states.length
    setWorkflow((prev) => ({
      ...prev,
      states: [...prev.states, {
        name: `state_${idx}`,
        label: `State ${idx + 1}`,
        color: COLORS[idx % COLORS.length],
        terminal: false,
      }],
    }))
    setDirty(true)
  }

  const removeState = (name: string) => {
    setWorkflow((prev) => ({
      ...prev,
      states: prev.states.filter((s) => s.name !== name),
      transitions: prev.transitions.filter((t) => t.from !== name && t.to !== name),
    }))
    setDirty(true)
  }

  const updateState = (name: string, updates: Partial<WorkflowState>) => {
    setWorkflow((prev) => ({
      ...prev,
      states: prev.states.map((s) => s.name === name ? { ...s, ...updates } : s),
    }))
    setDirty(true)
  }

  const addTransition = () => {
    if (!newTransition.from || !newTransition.to || !newTransition.label) {
      toast.error('From, To, and Label are required')
      return
    }
    setWorkflow((prev) => ({
      ...prev,
      transitions: [...prev.transitions, { ...newTransition }],
    }))
    setNewTransition({ from: '', to: '', label: '', groups: [], guard: '' })
    setTransitionDialog(false)
    setDirty(true)
  }

  const removeTransition = (idx: number) => {
    setWorkflow((prev) => ({
      ...prev,
      transitions: prev.transitions.filter((_, i) => i !== idx),
    }))
    setDirty(true)
  }

  const handleSave = async () => {
    if (!currentModel.id) {
      toast.error('Save the model first')
      return
    }
    setSaving(true)
    try {
      const res = await fetch(`/api/maker/models/${currentModel.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ workflow }),
      })
      const data = await res.json()
      if (data.success) {
        setCurrentModel({ ...currentModel, workflow })
        setDirty(false)
        toast.success('Workflow saved')
      } else {
        toast.error(data.error || 'Failed to save')
      }
    } catch {
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <MakerToolbar title={`Workflow: ${currentModel.name}`} onSave={handleSave} saving={saving} />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* State Field */}
        <div className="flex items-center gap-3">
          <Label>State Field:</Label>
          <Input
            value={workflow.field}
            onChange={(e) => { setWorkflow((prev) => ({ ...prev, field: e.target.value })); setDirty(true) }}
            className="w-48"
          />
        </div>

        {/* Visual State Diagram */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">States</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3 items-start">
              {workflow.states.map((state, idx) => (
                <div
                  key={state.name}
                  className="border rounded-lg p-3 min-w-[160px] space-y-2"
                  style={{ borderColor: state.color, borderWidth: 2 }}
                >
                  <div className="flex items-center gap-2">
                    {state.terminal ? (
                      <CheckCircle2 className="h-4 w-4" style={{ color: state.color }} />
                    ) : (
                      <Circle className="h-4 w-4" style={{ color: state.color }} />
                    )}
                    <Input
                      value={state.label}
                      onChange={(e) => updateState(state.name, { label: e.target.value })}
                      className="h-7 text-xs font-medium"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={state.name}
                      onChange={(e) => {
                        const oldName = state.name
                        const newName = e.target.value.replace(/[^a-z0-9_]/g, '')
                        setWorkflow((prev) => ({
                          ...prev,
                          states: prev.states.map((s) => s.name === oldName ? { ...s, name: newName } : s),
                          transitions: prev.transitions.map((t) => ({
                            ...t,
                            from: t.from === oldName ? newName : t.from,
                            to: t.to === oldName ? newName : t.to,
                          })),
                        }))
                        setDirty(true)
                      }}
                      className="h-6 text-[10px] font-mono"
                      placeholder="state_key"
                    />
                    <input
                      type="color"
                      value={state.color}
                      onChange={(e) => updateState(state.name, { color: e.target.value })}
                      className="h-6 w-6 border-0 p-0 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Switch
                        checked={state.terminal}
                        onCheckedChange={(v) => updateState(state.name, { terminal: v })}
                      />
                      <span className="text-[10px] text-muted-foreground">Terminal</span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeState(state.name)}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}

              <Button variant="outline" className="h-24 min-w-[120px] border-dashed" onClick={addState}>
                <Plus className="h-4 w-4 mr-1" />
                Add State
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Transitions */}
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Transitions</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setTransitionDialog(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Add Transition
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>From</TableHead>
                  <TableHead></TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead>Groups</TableHead>
                  <TableHead>Guard</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workflow.transitions.map((t, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <Badge variant="outline">{t.from === '*' ? 'Any' : t.from}</Badge>
                    </TableCell>
                    <TableCell><ArrowRight className="h-4 w-4 text-muted-foreground" /></TableCell>
                    <TableCell><Badge variant="outline">{t.to}</Badge></TableCell>
                    <TableCell className="font-medium">{t.label}</TableCell>
                    <TableCell className="text-xs">{t.groups?.join(', ') || '-'}</TableCell>
                    <TableCell className="font-mono text-xs">{t.guard || '-'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeTransition(idx)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {workflow.transitions.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-4">
                      No transitions. Add one to define state changes.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Add Transition Dialog */}
      <Dialog open={transitionDialog} onOpenChange={setTransitionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Transition</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>From State</Label>
                <Select value={newTransition.from} onValueChange={(v) => setNewTransition((p) => ({ ...p, from: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="*">Any (*)</SelectItem>
                    {workflow.states.map((s) => (
                      <SelectItem key={s.name} value={s.name}>{s.label} ({s.name})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>To State</Label>
                <Select value={newTransition.to} onValueChange={(v) => setNewTransition((p) => ({ ...p, to: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    {workflow.states.map((s) => (
                      <SelectItem key={s.name} value={s.name}>{s.label} ({s.name})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Button Label</Label>
              <Input
                value={newTransition.label}
                onChange={(e) => setNewTransition((p) => ({ ...p, label: e.target.value }))}
                placeholder="e.g., Confirm, Approve, Cancel"
              />
            </div>
            <div>
              <Label>Allowed Groups</Label>
              <MultiSelect
                options={groupOptions}
                value={newTransition.groups}
                onChange={(value) => setNewTransition((p: WorkflowTransition) => ({ ...p, groups: value }))}
                placeholder="Select groups..."
                searchPlaceholder="Search groups..."
                emptyMessage="No groups found"
              />
            </div>
            <div>
              <Label>Guard Method (optional)</Label>
              <Input
                value={newTransition.guard}
                onChange={(e) => setNewTransition((p) => ({ ...p, guard: e.target.value }))}
                placeholder="e.g., canConfirm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransitionDialog(false)}>Cancel</Button>
            <Button onClick={addTransition}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
