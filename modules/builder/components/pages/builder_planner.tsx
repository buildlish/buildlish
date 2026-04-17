import React, { useState, useCallback, useEffect } from 'react'
import { cn } from '@/lib/utils'
import {
  ClipboardList, Sparkles, Loader2, ChevronUp, ChevronDown,
  CheckCircle2, Circle, Play, ArrowRight, Database,
  GitBranch, Route, Trash2, RotateCcw, ExternalLink,
  Package, AlertCircle
} from 'lucide-react'

export const fullPage = true

interface PageProps {
  token: string
  user?: any
}

interface PlanTask {
  id: string
  title: string
  status: 'pending' | 'done' | 'skipped'
  skill?: string
  skillInput?: any
  notes?: string
}

interface PlanPhase {
  id: string
  name: string
  description: string
  sequence: number
  status: 'pending' | 'in_progress' | 'done'
  tasks: PlanTask[]
  notes?: string[]
}

interface PlanResult {
  name: string
  description: string
  phases: PlanPhase[]
  recommendation: any
  erdDiagram: string
  workflowDiagram: string
  userJourneyDiagram: string
  totalTasks: number
}

interface SavedPlan {
  id: string
  name: string
  description: string
  status: string
  phases: PlanPhase[]
  erdDiagram: string
  workflowDiagram: string
  userJourneyDiagram: string
  recommendation: any
  totalTasks: number
  completedTasks: number
  projectId?: string
  conversationId?: string
  createdAt: string
}

type DiagramTab = 'erd' | 'workflow' | 'journey'

const EXAMPLES = [
  { label: 'Restaurant POS', prompt: 'A point-of-sale system for restaurants supporting both dine-in (table-based) and counter/quick-service orders. Staff can select tables or create walk-in orders, add menu items, and send orders to the kitchen.' },
  { label: 'Inventory System', prompt: 'An inventory management system with products, warehouses, stock locations, and stock movements. Track quantities per location with batch and serial number tracking.' },
  { label: 'Helpdesk Tickets', prompt: 'A helpdesk ticketing system with tickets, categories, SLA tracking, and assignment to agents. Include priority levels and customer satisfaction rating.' },
  { label: 'Fleet Management', prompt: 'A fleet management module to track vehicles, drivers, fuel logs, maintenance schedules, and trip records. Include cost tracking per vehicle.' },
]

function PlannerPage({ token }: PageProps) {
  const [description, setDescription] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [plan, setPlan] = useState<PlanResult | null>(null)
  const [savedPlan, setSavedPlan] = useState<SavedPlan | null>(null)
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([])
  const [error, setError] = useState<string | null>(null)
  const [expandedPhases, setExpandedPhases] = useState<Set<string>>(new Set())
  const [diagramTab, setDiagramTab] = useState<DiagramTab>('erd')
  const [isSaving, setIsSaving] = useState(false)
  const [isBuilding, setIsBuilding] = useState(false)

  // Load saved plans on mount
  useEffect(() => {
    loadSavedPlans()
  }, [])

  const loadSavedPlans = async () => {
    try {
      const res = await fetch('/api/builder/planner', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) setSavedPlans(data.data || [])
    } catch {}
  }

  const generate = useCallback(async (overrideDesc?: string) => {
    const desc = overrideDesc || description.trim()
    if (!desc) return
    if (overrideDesc) setDescription(overrideDesc)

    setIsGenerating(true)
    setError(null)
    setPlan(null)
    setSavedPlan(null)

    try {
      const res = await fetch('/api/builder/planner/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ description: desc }),
      })
      const data = await res.json()
      if (data.success) {
        setPlan(data.data)
        // Expand all phases by default
        const allPhaseIds = new Set(data.data.phases.map((p: PlanPhase) => p.id))
        setExpandedPhases(allPhaseIds)
      } else {
        setError(data.error || 'Planning failed')
      }
    } catch (e: any) {
      setError(e.message || 'Network error')
    } finally {
      setIsGenerating(false)
    }
  }, [description, token])

  const savePlan = useCallback(async () => {
    if (!plan) return
    setIsSaving(true)
    setError(null)

    try {
      const res = await fetch('/api/builder/planner/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ description: description.trim() }),
      })
      const data = await res.json()
      if (data.success) {
        setSavedPlan(data.data.plan)
        loadSavedPlans()
      } else {
        setError(data.error || 'Save failed')
      }
    } catch (e: any) {
      setError(e.message || 'Network error')
    } finally {
      setIsSaving(false)
    }
  }, [plan, description, token])

  const loadPlan = useCallback(async (planId: string) => {
    try {
      const res = await fetch(`/api/builder/planner/${planId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        const p = data.data
        setSavedPlan(p)
        setPlan({
          name: p.name,
          description: p.description,
          phases: p.phases,
          recommendation: p.recommendation,
          erdDiagram: p.erdDiagram,
          workflowDiagram: p.workflowDiagram,
          userJourneyDiagram: p.userJourneyDiagram,
          totalTasks: p.totalTasks,
        })
        setDescription(p.requirement || p.description || '')
        const allPhaseIds = new Set((p.phases || []).map((ph: PlanPhase) => ph.id))
        setExpandedPhases(allPhaseIds)
      }
    } catch {}
  }, [token])

  const toggleTask = useCallback(async (phaseId: string, taskId: string, currentStatus: string) => {
    if (!savedPlan) return
    const newStatus = currentStatus === 'done' ? 'pending' : 'done'
    try {
      const res = await fetch(`/api/builder/planner/${savedPlan.id}/task`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ phaseId, taskId, status: newStatus }),
      })
      const data = await res.json()
      if (data.success) {
        setSavedPlan(prev => prev ? { ...prev, phases: data.data.phases, completedTasks: data.data.completedTasks, status: data.data.status } : null)
        setPlan(prev => prev ? { ...prev, phases: data.data.phases } : null)
      }
    } catch {}
  }, [savedPlan, token])

  const startBuild = useCallback(async () => {
    if (!savedPlan) return
    setIsBuilding(true)
    setError(null)

    try {
      const res = await fetch(`/api/builder/planner/${savedPlan.id}/build`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        setSavedPlan(prev => prev ? {
          ...prev,
          status: 'in_progress',
          projectId: data.data.projectId,
          conversationId: data.data.conversationId,
        } : null)
      } else {
        setError(data.error || 'Build failed')
      }
    } catch (e: any) {
      setError(e.message || 'Network error')
    } finally {
      setIsBuilding(false)
    }
  }, [savedPlan, token])

  const deletePlan = useCallback(async (planId: string) => {
    try {
      await fetch(`/api/builder/planner/${planId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      setSavedPlans(prev => prev.filter(p => p.id !== planId))
      if (savedPlan?.id === planId) {
        setSavedPlan(null)
        setPlan(null)
      }
    } catch {}
  }, [savedPlan, token])

  const togglePhase = (phaseId: string) => {
    setExpandedPhases(prev => {
      const next = new Set(prev)
      if (next.has(phaseId)) next.delete(phaseId)
      else next.add(phaseId)
      return next
    })
  }

  const activeDiagram = plan
    ? diagramTab === 'erd' ? plan.erdDiagram
    : diagramTab === 'workflow' ? plan.workflowDiagram
    : plan.userJourneyDiagram
    : ''

  const completedTasks = savedPlan?.completedTasks ?? 0
  const totalTasks = plan?.totalTasks ?? 0

  return (
    <div className="flex flex-col h-full bg-background overflow-auto">
      <div className="max-w-5xl mx-auto w-full px-6 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <ClipboardList className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-foreground">Planner</h1>
              <p className="text-sm text-muted-foreground">Plan before you build — phased roadmap with diagrams</p>
            </div>
          </div>

          {plan && !savedPlan && (
            <button
              onClick={savePlan}
              disabled={isSaving}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 shadow-sm transition-all"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Package className="h-4 w-4" />}
              Save Plan
            </button>
          )}

          {savedPlan && !savedPlan.conversationId && (
            <button
              onClick={startBuild}
              disabled={isBuilding}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500 shadow-sm transition-all"
            >
              {isBuilding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Continue Plan
            </button>
          )}

          {savedPlan?.conversationId && (
            <a
              href={`#builder_chat`}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 shadow-sm transition-all"
            >
              <ExternalLink className="h-4 w-4" />
              Open in Builder
            </a>
          )}
        </div>

        {/* Input Area */}
        {!plan && (
          <div className="space-y-3">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the module, customization, or feature you want to build... The planner will create a phased roadmap with ERP diagrams, workflow previews, and user journeys."
              className="w-full h-32 px-4 py-3 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground/60 resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
            <div className="flex items-center justify-between">
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map(ex => (
                  <button
                    key={ex.label}
                    onClick={() => generate(ex.prompt)}
                    className="px-2.5 py-1 text-xs rounded-lg bg-muted text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => generate()}
                disabled={!description.trim() || isGenerating}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all',
                  description.trim() && !isGenerating
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm'
                    : 'bg-muted text-muted-foreground cursor-not-allowed'
                )}
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Plan It
              </button>
            </div>
          </div>
        )}

        {/* Saved Plans List (when no active plan) */}
        {!plan && savedPlans.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Saved Plans</h3>
            <div className="grid gap-2">
              {savedPlans.map(sp => (
                <div key={sp.id} className="flex items-center justify-between px-4 py-3 rounded-lg border border-border bg-card hover:bg-accent/30 transition-colors">
                  <button onClick={() => loadPlan(sp.id)} className="flex-1 text-left">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground">{sp.name}</span>
                      <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium',
                        sp.status === 'completed' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' :
                        sp.status === 'in_progress' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400' :
                        'bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
                      )}>
                        {sp.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {sp.completedTasks}/{sp.totalTasks} tasks
                    </p>
                  </button>
                  <button onClick={() => deletePlan(sp.id)} className="p-1.5 rounded text-muted-foreground hover:text-destructive transition-colors">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Plan View */}
        {plan && (
          <div className="space-y-6 animate-fade-in-up">

            {/* Plan Header */}
            <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-card">
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-semibold text-foreground">
                    Project: {plan.name}
                  </h2>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {completedTasks} / {totalTasks}
                  </span>
                  {savedPlan && (
                    <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium',
                      savedPlan.status === 'completed' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' :
                      savedPlan.status === 'in_progress' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400' :
                      'bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
                    )}>
                      {savedPlan.status.replace('_', ' ')}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
              </div>
              <button
                onClick={() => { setPlan(null); setSavedPlan(null); setDescription('') }}
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                title="New Plan"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {/* Phases */}
            <div className="space-y-4">
              {plan.phases.map(phase => {
                const doneTasks = phase.tasks.filter(t => t.status === 'done').length
                const isExpanded = expandedPhases.has(phase.id)
                const phaseColor = phase.status === 'done' ? 'border-emerald-500/50' :
                  phase.status === 'in_progress' ? 'border-amber-500/50' : 'border-border'

                return (
                  <div key={phase.id} className={cn('rounded-xl border bg-card overflow-hidden', phaseColor)}>
                    {/* Phase Header */}
                    <button
                      onClick={() => togglePhase(phase.id)}
                      className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-accent/20 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-semibold',
                          phase.status === 'done'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                            : phase.status === 'in_progress'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                            : 'bg-muted text-muted-foreground'
                        )}>
                          Phase {phase.sequence}
                        </span>
                        <span className="text-sm font-semibold text-foreground">{phase.name}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={cn('text-xs font-medium',
                          doneTasks === phase.tasks.length ? 'text-emerald-500' : 'text-muted-foreground'
                        )}>
                          {doneTasks === phase.tasks.length ? (
                            <CheckCircle2 className="h-4 w-4 inline mr-1" />
                          ) : null}
                          {doneTasks} / {phase.tasks.length}
                        </span>
                        {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                      </div>
                    </button>

                    {/* Phase Body */}
                    {isExpanded && (
                      <div className="px-5 pb-4 space-y-3 border-t border-border/50">
                        <p className="text-sm text-muted-foreground pt-3">{phase.description}</p>

                        {/* Tasks */}
                        <div className="space-y-1.5">
                          {phase.tasks.map(task => (
                            <div key={task.id} className="flex items-start gap-3 py-1.5">
                              <button
                                onClick={() => savedPlan && toggleTask(phase.id, task.id, task.status)}
                                disabled={!savedPlan}
                                className={cn(
                                  'mt-0.5 shrink-0 transition-colors',
                                  savedPlan ? 'cursor-pointer' : 'cursor-default'
                                )}
                              >
                                {task.status === 'done' ? (
                                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" />
                                ) : (
                                  <Circle className="h-4.5 w-4.5 text-muted-foreground/40" />
                                )}
                              </button>
                              <div className="flex-1 min-w-0">
                                <span className={cn(
                                  'text-sm',
                                  task.status === 'done' ? 'text-muted-foreground line-through' : 'text-foreground'
                                )}>
                                  {task.title}
                                </span>
                                {task.notes && (
                                  <p className="text-xs text-muted-foreground/70 mt-0.5">{task.notes}</p>
                                )}
                              </div>
                              {task.skill && (
                                <span className="shrink-0 px-1.5 py-0.5 text-[10px] rounded bg-violet-100 text-violet-600 dark:bg-violet-900/20 dark:text-violet-400 font-mono">
                                  {task.skill}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>

                        {/* Phase Notes */}
                        {phase.notes && phase.notes.length > 0 && (
                          <div className="pt-2 border-t border-border/30">
                            <p className="text-xs font-medium text-muted-foreground mb-1">Notes</p>
                            {phase.notes.map((note, i) => (
                              <p key={i} className="text-xs text-muted-foreground/70">{note}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Mermaid Diagrams */}
            {(plan.erdDiagram || plan.workflowDiagram || plan.userJourneyDiagram) && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">Diagrams</h3>
                  <div className="flex rounded-lg border border-border overflow-hidden">
                    {plan.erdDiagram && (
                      <button
                        onClick={() => setDiagramTab('erd')}
                        className={cn(
                          'flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors',
                          diagramTab === 'erd' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
                        )}
                      >
                        <Database className="h-3.5 w-3.5" /> ERD
                      </button>
                    )}
                    {plan.workflowDiagram && (
                      <button
                        onClick={() => setDiagramTab('workflow')}
                        className={cn(
                          'flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors border-l border-border',
                          diagramTab === 'workflow' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
                        )}
                      >
                        <GitBranch className="h-3.5 w-3.5" /> Workflow
                      </button>
                    )}
                    {plan.userJourneyDiagram && (
                      <button
                        onClick={() => setDiagramTab('journey')}
                        className={cn(
                          'flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors border-l border-border',
                          diagramTab === 'journey' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
                        )}
                      >
                        <Route className="h-3.5 w-3.5" /> User Journey
                      </button>
                    )}
                  </div>
                </div>

                {/* Mermaid Code Block */}
                {activeDiagram && (
                  <div className="rounded-xl border border-border bg-muted/30 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2 border-b border-border/50 bg-muted/50">
                      <span className="text-xs font-mono text-muted-foreground">
                        {diagramTab === 'erd' ? 'entity-relationship.mermaid' :
                         diagramTab === 'workflow' ? 'workflow-states.mermaid' :
                         'user-journey.mermaid'}
                      </span>
                      <button
                        onClick={() => navigator.clipboard.writeText(activeDiagram)}
                        className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Copy
                      </button>
                    </div>
                    <pre className="p-4 text-xs font-mono text-foreground/80 overflow-x-auto whitespace-pre leading-relaxed max-h-[400px] overflow-y-auto">
                      {activeDiagram}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default PlannerPage
