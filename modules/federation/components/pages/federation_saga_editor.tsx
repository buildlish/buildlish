/**
 * Federation → Saga Editor
 *
 * Single-page no-code editor for SagaTemplate rows. Lets users:
 *   • List existing saga templates with run / success / rollback stats
 *   • Create or edit a saga visually (name + code + steps)
 *   • Configure each step's forward + compensate ops (local / remote / custom)
 *   • Run a saga with custom input and view the SagaResult inline
 *   • Inspect committed/rolled-back step outputs without leaving the page
 *
 * Backed by:
 *   GET    /api/v1/saga_templates           — list
 *   POST   /api/v1/saga_templates           — create
 *   PUT    /api/v1/saga_templates/:id       — update
 *   DELETE /api/v1/saga_templates/:id       — delete
 *   POST   /api/v1/saga_templates/:id/run   — execute
 *   GET    /api/v1/services                 — for the remote service dropdown
 *   GET    /api/v1/sagas/:id                — for full execution detail
 */
import { useEffect, useState, useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select'
import {
  Workflow, Plus, Trash2, Play, Save, X, Copy,
  ArrowDown, RotateCcw, CheckCircle2, AlertTriangle, Power,
  ChevronRight, Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'

// ─── Types matching @buildlish/core ────────────────────────

type StepKind = 'local' | 'remote' | 'custom'

interface LocalStepOp {
  kind: 'local'
  model: string
  op: 'create' | 'update' | 'delete' | 'findById' | string
  input?: any
  idFrom?: string
}

interface RemoteStepOp {
  kind: 'remote'
  service: string
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  input?: any
  timeoutMs?: number
}

interface CustomStepOp {
  kind: 'custom'
  /** Reference to a server-registered custom step factory (out of scope for the no-code UI) */
  ref: string
}

type StepOp = LocalStepOp | RemoteStepOp | CustomStepOp

interface SagaStep {
  name: string
  forward: StepOp
  compensate?: StepOp
  maxRetries?: number
  backoffMs?: number
}

interface SagaDefinition {
  name: string
  steps: SagaStep[]
  tags?: string[]
}

interface SagaTemplate {
  id: string
  name: string
  code: string
  description?: string
  isActive: boolean
  source: 'manual' | 'ai_generated' | 'imported' | 'template'
  definition: SagaDefinition
  defaultInput?: Record<string, any>
  runCount: number
  successCount: number
  rollbackCount: number
  lastRunAt?: string
  lastSagaId?: string
  updatedAt: string
}

interface ServiceSummary {
  code: string
  name: string
  models: string[]
}

interface RunResult {
  sagaId: string
  name: string
  success: boolean
  results: Record<string, any>
  compensated: string[]
  error?: { step: string; message: string }
  startedAt: string
  finishedAt: string
}

interface PageProps {
  token: string
}

// ─── Page ──────────────────────────────────────────────────

export default function FederationSagaEditor({ token }: PageProps) {
  const [templates, setTemplates] = useState<SagaTemplate[] | null>(null)
  const [services, setServices] = useState<ServiceSummary[]>([])
  const [selected, setSelected] = useState<SagaTemplate | null>(null)
  const [draft, setDraft] = useState<SagaTemplate | null>(null)
  const [runResult, setRunResult] = useState<RunResult | null>(null)
  const [runInputText, setRunInputText] = useState<string>('{}')
  const [running, setRunning] = useState(false)
  const [saving, setSaving] = useState(false)

  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }),
    [token],
  )

  // ── Loaders ──
  const loadTemplates = async () => {
    try {
      const res = await fetch('/api/v1/saga_templates?orderBy=-updatedAt&limit=200', { headers })
      const body = await res.json()
      if (!res.ok || !body.success) throw new Error(body.error || `HTTP ${res.status}`)
      setTemplates(body.data || [])
    } catch (err: any) {
      toast.error(`Load failed: ${err.message}`)
      setTemplates([])
    }
  }

  const loadServices = async () => {
    try {
      const res = await fetch('/api/v1/services', { headers })
      const body = await res.json()
      if (res.ok && body.success) setServices(body.data || [])
    } catch {
      setServices([])
    }
  }

  useEffect(() => {
    loadTemplates()
    loadServices()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Draft helpers ──
  const startNewDraft = () => {
    setSelected(null)
    setRunResult(null)
    setRunInputText('{}')
    setDraft({
      id: `draft-${Date.now()}`,
      name: 'Untitled saga',
      code: `saga_${Date.now()}`,
      description: '',
      isActive: true,
      source: 'manual',
      definition: { name: 'untitled', steps: [] },
      runCount: 0, successCount: 0, rollbackCount: 0,
      updatedAt: new Date().toISOString(),
    } as SagaTemplate)
  }

  const startEditing = (tmpl: SagaTemplate) => {
    setSelected(tmpl)
    setRunResult(null)
    setRunInputText(JSON.stringify(tmpl.defaultInput || {}, null, 2))
    setDraft(JSON.parse(JSON.stringify(tmpl))) // deep clone
  }

  const cancelDraft = () => {
    setDraft(null)
    setRunResult(null)
  }

  const patchDraft = (patch: Partial<SagaTemplate>) => {
    if (!draft) return
    setDraft({ ...draft, ...patch })
  }

  const patchDefinition = (patch: Partial<SagaDefinition>) => {
    if (!draft) return
    setDraft({ ...draft, definition: { ...draft.definition, ...patch } })
  }

  const addStep = () => {
    if (!draft) return
    const idx = draft.definition.steps.length + 1
    const newStep: SagaStep = {
      name: `step_${idx}`,
      forward: { kind: 'local', model: '', op: 'create' } as LocalStepOp,
    }
    patchDefinition({ steps: [...draft.definition.steps, newStep] })
  }

  const updateStep = (i: number, patch: Partial<SagaStep>) => {
    if (!draft) return
    const next = [...draft.definition.steps]
    next[i] = { ...next[i]!, ...patch }
    patchDefinition({ steps: next })
  }

  const removeStep = (i: number) => {
    if (!draft) return
    patchDefinition({ steps: draft.definition.steps.filter((_, idx) => idx !== i) })
  }

  // ── Persistence ──
  const saveDraft = async () => {
    if (!draft) return
    setSaving(true)
    try {
      const isNew = draft.id.startsWith('draft-')
      const payload: any = {
        name: draft.name,
        code: draft.code,
        description: draft.description,
        isActive: draft.isActive,
        source: draft.source,
        definition: draft.definition,
        defaultInput: draft.defaultInput,
      }
      const url = isNew ? '/api/v1/saga_templates' : `/api/v1/saga_templates/${draft.id}`
      const method = isNew ? 'POST' : 'PUT'
      const res = await fetch(url, { method, headers, body: JSON.stringify(payload) })
      const body = await res.json()
      if (!res.ok || !body.success) throw new Error(body.error || `HTTP ${res.status}`)

      toast.success(isNew ? 'Saga template created' : 'Saga template updated')
      await loadTemplates()
      const saved: SagaTemplate = body.data
      setSelected(saved)
      setDraft(saved)
    } catch (err: any) {
      toast.error(`Save failed: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  const deleteTemplate = async (tmpl: SagaTemplate) => {
    if (!confirm(`Delete saga template "${tmpl.name}"?`)) return
    try {
      const res = await fetch(`/api/v1/saga_templates/${tmpl.id}`, { method: 'DELETE', headers })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      toast.success('Deleted')
      if (selected?.id === tmpl.id) { setSelected(null); setDraft(null) }
      await loadTemplates()
    } catch (err: any) {
      toast.error(`Delete failed: ${err.message}`)
    }
  }

  const toggleActive = async (tmpl: SagaTemplate) => {
    try {
      const res = await fetch(`/api/v1/saga_templates/${tmpl.id}`, {
        method: 'PUT', headers,
        body: JSON.stringify({ ...tmpl, isActive: !tmpl.isActive }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      await loadTemplates()
    } catch (err: any) {
      toast.error(`Toggle failed: ${err.message}`)
    }
  }

  // ── Execution ──
  const runSaga = async () => {
    if (!draft || draft.id.startsWith('draft-')) {
      toast.error('Save the saga first, then run it')
      return
    }
    let parsedInput: Record<string, any> = {}
    try { parsedInput = JSON.parse(runInputText || '{}') }
    catch (e: any) { return toast.error(`Input JSON invalid: ${e.message}`) }

    setRunning(true)
    setRunResult(null)
    try {
      const res = await fetch(`/api/v1/saga_templates/${draft.id}/run`, {
        method: 'POST', headers,
        body: JSON.stringify({ input: parsedInput }),
      })
      const body = await res.json()
      if (!res.ok || !body.success) throw new Error(body.error || `HTTP ${res.status}`)
      setRunResult(body.data as RunResult)
      if (body.data.success) toast.success(`Saga committed`)
      else                    toast.warning(`Saga rolled back at "${body.data.error?.step}"`)
      loadTemplates() // refresh stats
    } catch (err: any) {
      toast.error(`Run failed: ${err.message}`)
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Workflow className="h-5 w-5 text-primary" />
            Saga Editor
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Build distributed transactions visually. Each saga is a sequence of steps
            that runs across local models and remote services with automatic compensation.
          </p>
        </div>
        <Button onClick={startNewDraft}>
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          New saga
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
        {/* ── Sidebar: template list ── */}
        <Card className="self-start">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Templates</CardTitle>
            <CardDescription className="text-xs">
              {templates?.length ?? 0} saga{templates?.length === 1 ? '' : 's'}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-2 pt-0">
            <ScrollArea className="max-h-[calc(100vh-260px)]">
              <div className="space-y-1">
                {templates === null && [0, 1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-md" />)}
                {templates?.length === 0 && (
                  <p className="text-xs text-muted-foreground p-2 text-center">
                    No saga templates yet. Click "New saga" to create one.
                  </p>
                )}
                {templates?.map((tmpl) => (
                  <button
                    key={tmpl.id}
                    onClick={() => startEditing(tmpl)}
                    className={`w-full text-start px-2 py-1.5 rounded-md transition-colors group ${
                      selected?.id === tmpl.id ? 'bg-accent' : 'hover:bg-accent/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium truncate flex-1">{tmpl.name}</span>
                      {!tmpl.isActive && (
                        <Badge variant="secondary" className="text-[10px] h-4 px-1">paused</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <code className="text-[10px] text-muted-foreground truncate flex-1">{tmpl.code}</code>
                      {tmpl.runCount > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          {tmpl.successCount}/{tmpl.runCount}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* ── Editor pane ── */}
        {!draft && (
          <Card>
            <CardContent className="py-16 text-center">
              <Sparkles className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm font-medium">Pick a template, or create a new one</p>
              <p className="text-xs text-muted-foreground mt-1">
                Each saga is stored as a row in <code>saga_templates</code> and can be
                executed on demand or triggered from other modules.
              </p>
            </CardContent>
          </Card>
        )}

        {draft && (
          <div className="space-y-3">
            {/* Header card with name/code/active/source + actions */}
            <Card>
              <CardContent className="p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">Name</label>
                    <Input
                      value={draft.name}
                      onChange={(e) => patchDraft({ name: e.target.value })}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">Code (stable id)</label>
                    <Input
                      value={draft.code}
                      onChange={(e) => patchDraft({ code: e.target.value })}
                      className="h-8 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs">
                      <Switch
                        checked={draft.isActive}
                        onCheckedChange={(c) => patchDraft({ isActive: c })}
                      />
                      Active
                    </label>
                    <Badge variant="outline" className="text-[10px]">{draft.source}</Badge>
                    {!draft.id.startsWith('draft-') && (
                      <span className="text-[11px] text-muted-foreground">
                        {draft.runCount} run{draft.runCount === 1 ? '' : 's'} ·
                        {' '}{draft.successCount} ok ·
                        {' '}{draft.rollbackCount} rolled back
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {!draft.id.startsWith('draft-') && (
                      <>
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => toggleActive(draft)}>
                          <Power className={`h-3.5 w-3.5 ${draft.isActive ? 'text-success' : 'text-muted-foreground'}`} />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteTemplate(draft)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                    <Button size="sm" variant="ghost" onClick={cancelDraft}>
                      <X className="h-3.5 w-3.5 mr-1" /> Cancel
                    </Button>
                    <Button size="sm" onClick={saveDraft} disabled={saving}>
                      <Save className="h-3.5 w-3.5 mr-1" /> {saving ? 'Saving…' : 'Save'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Steps */}
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Steps ({draft.definition.steps.length})</CardTitle>
                  <Button size="sm" variant="outline" onClick={addStep}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add step
                  </Button>
                </div>
                <CardDescription className="text-xs">
                  Steps run in order. If any fails, compensations run in reverse order.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {draft.definition.steps.length === 0 && (
                  <p className="text-xs text-muted-foreground py-6 text-center border border-dashed rounded-md">
                    No steps yet. Click "Add step" to begin.
                  </p>
                )}
                {draft.definition.steps.map((step, i) => (
                  <div key={i}>
                    <StepCard
                      step={step}
                      index={i}
                      services={services}
                      onChange={(patch) => updateStep(i, patch)}
                      onRemove={() => removeStep(i)}
                    />
                    {i < draft.definition.steps.length - 1 && (
                      <div className="flex justify-center py-1">
                        <ArrowDown className="h-3.5 w-3.5 text-muted-foreground/40" />
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Test run */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Play className="h-3.5 w-3.5" />
                  Test run
                </CardTitle>
                <CardDescription className="text-xs">
                  Execute this saga with custom input. Save the template first.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Input (JSON)</label>
                  <Textarea
                    value={runInputText}
                    onChange={(e) => setRunInputText(e.target.value)}
                    className="text-xs font-mono min-h-[80px]"
                    placeholder='{ "orderId": "ord-123", "total": 500 }'
                  />
                </div>
                <Button onClick={runSaga} disabled={running || draft.id.startsWith('draft-')}>
                  <Play className="h-3.5 w-3.5 mr-1" />
                  {running ? 'Running…' : 'Run saga'}
                </Button>

                {runResult && <RunResultView result={runResult} steps={draft.definition.steps} />}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Step card ─────────────────────────────────────────────

function StepCard({
  step, index, services, onChange, onRemove,
}: {
  step: SagaStep
  index: number
  services: ServiceSummary[]
  onChange: (patch: Partial<SagaStep>) => void
  onRemove: () => void
}) {
  const [showCompensate, setShowCompensate] = useState(!!step.compensate)

  return (
    <div className="rounded-md border bg-card p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="text-[10px] h-4 px-1 font-mono">#{index + 1}</Badge>
          <Input
            value={step.name}
            onChange={(e) => onChange({ name: e.target.value })}
            className="h-7 text-xs font-mono"
            placeholder="step_name"
          />
        </div>
        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={onRemove}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="space-y-2">
        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Forward</div>
        <StepOpEditor
          op={step.forward}
          services={services}
          onChange={(op) => onChange({ forward: op })}
        />
      </div>

      <div className="space-y-2 pt-1 border-t">
        <div className="flex items-center justify-between">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Compensate (optional)</div>
          <label className="flex items-center gap-1.5 text-xs">
            <Switch
              checked={showCompensate}
              onCheckedChange={(c) => {
                setShowCompensate(c)
                if (c && !step.compensate) {
                  onChange({ compensate: { kind: 'local', model: '', op: 'delete' } as LocalStepOp })
                } else if (!c) {
                  onChange({ compensate: undefined })
                }
              }}
            />
            Enabled
          </label>
        </div>
        {showCompensate && step.compensate && (
          <StepOpEditor
            op={step.compensate}
            services={services}
            onChange={(op) => onChange({ compensate: op })}
          />
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1 border-t">
        <div className="space-y-1">
          <label className="text-[11px] text-muted-foreground">Retries</label>
          <Input
            type="number"
            value={step.maxRetries ?? 0}
            onChange={(e) => onChange({ maxRetries: Math.max(0, Number(e.target.value) || 0) })}
            className="h-7 text-xs"
            min={0}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] text-muted-foreground">Backoff (ms)</label>
          <Input
            type="number"
            value={step.backoffMs ?? 200}
            onChange={(e) => onChange({ backoffMs: Math.max(0, Number(e.target.value) || 0) })}
            className="h-7 text-xs"
            min={0}
          />
        </div>
      </div>
    </div>
  )
}

// ─── Step op editor (local / remote / custom) ─────────────

function StepOpEditor({
  op, services, onChange,
}: {
  op: StepOp
  services: ServiceSummary[]
  onChange: (next: StepOp) => void
}) {
  const inputText = JSON.stringify(op.input ?? '', null, 2)

  const updateInput = (text: string) => {
    try {
      const parsed = text.trim() === '' ? undefined : JSON.parse(text)
      onChange({ ...op, input: parsed } as StepOp)
    } catch {
      // Invalid JSON — ignore until user fixes it
    }
  }

  return (
    <div className="space-y-2 bg-muted/30 rounded-md p-2">
      <div className="flex items-center gap-1.5">
        <label className="text-[11px] text-muted-foreground w-12">Kind</label>
        <Select
          value={op.kind}
          onValueChange={(kind: StepKind) => {
            if (kind === 'local')  onChange({ kind: 'local', model: '', op: 'create' } as LocalStepOp)
            if (kind === 'remote') onChange({ kind: 'remote', service: '', method: 'POST', path: '' } as RemoteStepOp)
            if (kind === 'custom') onChange({ kind: 'custom', ref: '' } as CustomStepOp)
          }}
        >
          <SelectTrigger className="h-7 text-xs flex-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="local"  className="text-xs">Local (model in this process)</SelectItem>
            <SelectItem value="remote" className="text-xs">Remote (HTTP to another service)</SelectItem>
            <SelectItem value="custom" className="text-xs">Custom (registered factory)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {op.kind === 'local' && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground">Model (table name)</label>
              <Input
                value={op.model}
                onChange={(e) => onChange({ ...op, model: e.target.value })}
                placeholder="crm_leads"
                className="h-7 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground">Op</label>
              <Select value={op.op} onValueChange={(v) => onChange({ ...op, op: v })}>
                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['create', 'update', 'delete', 'findById'].map((o) => (
                    <SelectItem key={o} value={o} className="text-xs">{o}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {(op.op === 'update' || op.op === 'delete') && (
            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground">
                idFrom (e.g. <code>out.id</code> — JS expression on previous step's output)
              </label>
              <Input
                value={op.idFrom || ''}
                onChange={(e) => onChange({ ...op, idFrom: e.target.value })}
                placeholder="out.id"
                className="h-7 text-xs font-mono"
              />
            </div>
          )}
        </>
      )}

      {op.kind === 'remote' && (
        <>
          <div className="grid grid-cols-[1fr_120px] gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground">Service</label>
              <Select value={op.service} onValueChange={(v) => onChange({ ...op, service: v })}>
                <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="Pick a service" /></SelectTrigger>
                <SelectContent>
                  {services.map((s) => (
                    <SelectItem key={s.code} value={s.code} className="text-xs">
                      {s.code} <span className="text-muted-foreground">— {s.models.length} models</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground">Method</label>
              <Select value={op.method} onValueChange={(v: any) => onChange({ ...op, method: v })}>
                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const).map((m) => (
                    <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-muted-foreground">Path</label>
            <Input
              value={op.path}
              onChange={(e) => onChange({ ...op, path: e.target.value })}
              placeholder="/api/v1/invoices"
              className="h-7 text-xs font-mono"
            />
          </div>
        </>
      )}

      {op.kind === 'custom' && (
        <div className="space-y-1">
          <label className="text-[11px] text-muted-foreground">Custom factory ref</label>
          <Input
            value={op.ref}
            onChange={(e) => onChange({ ...op, ref: e.target.value })}
            placeholder="my_module.my_custom_step"
            className="h-7 text-xs font-mono"
          />
        </div>
      )}

      {op.kind !== 'custom' && (
        <div className="space-y-1">
          <label className="text-[11px] text-muted-foreground">Input (JSON, or omit)</label>
          <Textarea
            defaultValue={inputText}
            onBlur={(e) => updateInput(e.target.value)}
            className="text-[11px] font-mono min-h-[50px]"
            placeholder='{ "name": "{{ trigger.name }}" }'
          />
        </div>
      )}
    </div>
  )
}

// ─── Run result view ──────────────────────────────────────

function RunResultView({ result, steps }: { result: RunResult; steps: SagaStep[] }) {
  const durationMs = new Date(result.finishedAt).getTime() - new Date(result.startedAt).getTime()

  return (
    <div className="border-t pt-3 mt-2 space-y-3">
      <div className="flex items-center gap-2">
        {result.success ? (
          <Badge className="bg-success/10 text-success border-success/20">
            <CheckCircle2 className="h-3 w-3 mr-1" /> Committed
          </Badge>
        ) : (
          <Badge className="bg-warning/10 text-warning border-warning/20">
            <RotateCcw className="h-3 w-3 mr-1" /> Rolled back
          </Badge>
        )}
        <span className="text-xs text-muted-foreground">
          {(durationMs / 1000).toFixed(2)}s · saga {result.sagaId.slice(0, 8)}
        </span>
        <Button
          size="sm" variant="ghost" className="h-6 px-1 text-[11px] ml-auto"
          onClick={() => { navigator.clipboard.writeText(result.sagaId); toast.success('Saga id copied') }}
        >
          <Copy className="h-3 w-3 mr-1" /> id
        </Button>
      </div>

      {result.error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs">
          <div className="font-medium text-destructive flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" /> Failed at "{result.error.step}"
          </div>
          <div className="text-destructive/80 mt-1">{result.error.message}</div>
        </div>
      )}

      <div className="space-y-1.5">
        {steps.map((step) => {
          const out = result.results[step.name]
          const isCompensated = result.compensated.includes(step.name)
          const isFailed = result.error?.step === step.name
          const isCommitted = out !== undefined && !isFailed
          return (
            <div key={step.name} className="rounded-md border bg-muted/30 p-2">
              <div className="flex items-center gap-1.5 text-xs">
                {isFailed && <AlertTriangle className="h-3.5 w-3.5 text-destructive" />}
                {isCommitted && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                {!isFailed && !isCommitted && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40" />}
                <code className="flex-1 font-mono">{step.name}</code>
                {isCompensated && (
                  <Badge variant="outline" className="text-[10px] h-4 px-1">compensated</Badge>
                )}
              </div>
              {out !== undefined && (
                <pre className="text-[11px] font-mono bg-background/60 rounded mt-1 p-1.5 overflow-x-auto">
                  {JSON.stringify(out, null, 2)}
                </pre>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
