/**
 * Federation → Sagas page
 *
 * Visualizes distributed transactions executed through Saga.run().
 * For each saga we show status (committed / rolled_back / running),
 * step list with per-step outcomes, and timing.
 *
 * Backed by:
 *   GET /api/v1/sagas         — recent executions
 *   GET /api/v1/sagas/:id     — full detail with all step results
 */
import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from '@/components/ui/sheet'
import {
  Workflow, RefreshCw, CheckCircle2, XCircle, RotateCcw, Clock, ChevronRight,
} from 'lucide-react'
import { toast } from 'sonner'

interface PersistedSaga {
  sagaId: string
  name: string
  traceId: string
  input: Record<string, any>
  definition: { name: string; steps: Array<{ name: string }> }
  state:
    | { status: 'running'; currentStep: string; completed: string[]; results: Record<string, any> }
    | { status: 'committed'; completed: string[]; results: Record<string, any> }
    | { status: 'compensating'; failedStep: string; compensated: string[]; results: Record<string, any> }
    | { status: 'rolled_back'; failedStep: string; compensated: string[]; results: Record<string, any>; error: string }
    | { status: 'failed'; failedStep: string; error: string; results: Record<string, any> }
  startedAt: string
  updatedAt: string
}

interface PageProps {
  token: string
}

const STATUS_META: Record<string, { label: string; icon: any; cls: string }> = {
  committed:    { label: 'Committed',    icon: CheckCircle2, cls: 'bg-success/10 text-success border-success/20' },
  rolled_back:  { label: 'Rolled back',  icon: RotateCcw,    cls: 'bg-warning/10 text-warning border-warning/20' },
  compensating: { label: 'Compensating', icon: RotateCcw,    cls: 'bg-warning/10 text-warning border-warning/20 animate-pulse' },
  running:      { label: 'Running',      icon: Clock,        cls: 'bg-info/10 text-info border-info/20 animate-pulse' },
  failed:       { label: 'Failed',       icon: XCircle,      cls: 'bg-destructive/10 text-destructive border-destructive/20' },
}

export default function FederationSagas({ token }: PageProps) {
  const [sagas, setSagas] = useState<PersistedSaga[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [selected, setSelected] = useState<PersistedSaga | null>(null)

  const load = async () => {
    setRefreshing(true)
    setError(null)
    try {
      const res = await fetch('/api/v1/sagas?limit=100', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = await res.json()
      if (!res.ok || !body.success) throw new Error(body.error || `HTTP ${res.status}`)
      setSagas(body.data as PersistedSaga[])
    } catch (err: any) {
      setError(err.message)
      toast.error(`Failed to load sagas: ${err.message}`)
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const total      = sagas?.length ?? 0
  const committed  = sagas?.filter((s) => s.state.status === 'committed').length ?? 0
  const rolledBack = sagas?.filter((s) => s.state.status === 'rolled_back').length ?? 0
  const inFlight   = sagas?.filter((s) => s.state.status === 'running' || s.state.status === 'compensating').length ?? 0

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Workflow className="h-5 w-5 text-primary" />
            Saga Executions
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Distributed transactions executed across one or more services. Each saga has step-by-step
            history with automatic compensation on failure.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={refreshing}>
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SummaryStat label="Total"        value={total}      icon={Workflow} />
        <SummaryStat label="Committed"    value={committed}  icon={CheckCircle2} accent="text-success" />
        <SummaryStat label="Rolled back"  value={rolledBack} icon={RotateCcw}    accent={rolledBack > 0 ? 'text-warning' : 'text-muted-foreground'} />
        <SummaryStat label="In flight"    value={inFlight}   icon={Clock}        accent={inFlight > 0 ? 'text-info' : 'text-muted-foreground'} />
      </div>

      {error && (
        <Card className="border-destructive/30">
          <CardContent className="py-3 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}

      {sagas === null && !error && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-md" />)}
        </div>
      )}

      {sagas?.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center">
            <Workflow className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm font-medium">No saga executions yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Run a distributed transaction with <code>Saga.run(...)</code> to see it here.
            </p>
          </CardContent>
        </Card>
      )}

      {sagas && sagas.length > 0 && (
        <ScrollArea className="max-h-[calc(100vh-280px)]">
          <div className="space-y-2">
            {sagas.map((saga) => (
              <SagaRow key={saga.sagaId} saga={saga} onClick={() => setSelected(saga)} />
            ))}
          </div>
        </ScrollArea>
      )}

      <SagaDetailSheet saga={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

function SummaryStat({
  label, value, icon: Icon, accent = 'text-foreground',
}: {
  label: string; value: number | string; icon: any; accent?: string
}) {
  return (
    <Card>
      <CardContent className="p-3 flex items-center gap-3">
        <div className="rounded-md bg-muted p-2">
          <Icon className={`h-4 w-4 ${accent}`} />
        </div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className={`text-lg font-semibold ${accent}`}>{value}</div>
        </div>
      </CardContent>
    </Card>
  )
}

function SagaRow({ saga, onClick }: { saga: PersistedSaga; onClick: () => void }) {
  const meta = STATUS_META[saga.state.status] || STATUS_META.failed!
  const Icon = meta.icon
  const durationMs = new Date(saga.updatedAt).getTime() - new Date(saga.startedAt).getTime()
  const totalSteps = saga.definition.steps.length
  const completedCount = (saga.state as any).completed?.length ?? (saga.state as any).compensated?.length ?? 0

  return (
    <button
      onClick={onClick}
      className="w-full text-start rounded-md border bg-card p-3 hover:bg-accent/30 transition-colors group"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-sm font-medium truncate">{saga.name}</p>
            <Badge variant="outline" className="text-[10px] h-4 px-1 font-mono">{saga.sagaId.slice(0, 8)}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {completedCount}/{totalSteps} steps · {(durationMs / 1000).toFixed(2)}s · started {new Date(saga.startedAt).toLocaleString()}
          </p>
        </div>
        <Badge className={`shrink-0 ${meta.cls}`}>
          <Icon className="h-3 w-3 mr-1" />
          {meta.label}
        </Badge>
        <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </button>
  )
}

function SagaDetailSheet({ saga, onClose }: { saga: PersistedSaga | null; onClose: () => void }) {
  if (!saga) return null

  const meta = STATUS_META[saga.state.status] || STATUS_META.failed!
  const completed = (saga.state as any).completed ?? Object.keys(saga.state.results || {})
  const compensated = (saga.state as any).compensated ?? []
  const failedStep = (saga.state as any).failedStep
  const errorMsg = (saga.state as any).error

  return (
    <Sheet open={!!saga} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-[600px] sm:w-[680px] !max-w-[680px] p-0 flex flex-col">
        <SheetHeader className="px-4 py-3 border-b">
          <div className="flex items-center gap-2">
            <Workflow className="h-4 w-4 text-primary" />
            <SheetTitle className="text-sm font-semibold">{saga.name}</SheetTitle>
            <Badge className={meta.cls}>{meta.label}</Badge>
          </div>
          <SheetDescription className="text-xs font-mono">
            {saga.sagaId} · trace {saga.traceId.slice(0, 12)}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <div className="px-4 py-3 space-y-4">
            <div>
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">Input</div>
              <pre className="text-[11px] font-mono bg-muted/40 rounded-md p-2 overflow-x-auto">
                {JSON.stringify(saga.input, null, 2)}
              </pre>
            </div>

            {errorMsg && (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs">
                <div className="font-medium text-destructive mb-0.5">Error in step "{failedStep}"</div>
                <div className="text-destructive/80">{errorMsg}</div>
              </div>
            )}

            <div>
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-2">
                Steps ({saga.definition.steps.length})
              </div>
              <div className="space-y-1.5">
                {saga.definition.steps.map((step) => {
                  const isCompleted = completed.includes(step.name)
                  const isFailed = failedStep === step.name
                  const isCompensated = compensated.includes(step.name)
                  const output = saga.state.results?.[step.name]
                  const status = isFailed ? 'failed' : isCompleted ? 'committed' : 'pending'
                  const statusMeta = STATUS_META[status] || { cls: 'bg-muted', icon: Clock, label: status }
                  const StatusIcon = statusMeta.icon

                  return (
                    <div key={step.name} className="rounded-md border bg-card p-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <StatusIcon className={`h-3.5 w-3.5 shrink-0 ${isFailed ? 'text-destructive' : isCompleted ? 'text-success' : 'text-muted-foreground'}`} />
                          <span className="text-xs font-medium truncate">{step.name}</span>
                          {isCompensated && (
                            <Badge variant="outline" className="text-[10px] h-4 px-1">compensated</Badge>
                          )}
                        </div>
                      </div>
                      {output !== undefined && (
                        <pre className="text-[11px] font-mono bg-muted/40 rounded mt-1.5 p-1.5 overflow-x-auto">
                          {JSON.stringify(output, null, 2)}
                        </pre>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground border-t pt-3">
              <div>Started:&nbsp;&nbsp;{new Date(saga.startedAt).toLocaleString()}</div>
              <div>Updated:&nbsp;&nbsp;{new Date(saga.updatedAt).toLocaleString()}</div>
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
