import React, { useState, useCallback } from 'react'
import { cn } from '@/lib/utils'
import {
  Brain, ArrowRight, Sparkles, Database, Workflow, Menu,
  Loader2, CheckCircle2, Copy, ChevronDown, ChevronUp,
  Package, Boxes, Layers, GitBranch
} from 'lucide-react'

export const fullPage = true

interface CoPilotPageProps {
  token: string
  user?: any
}

interface Recommendation {
  suggestedModels: Array<{
    name: string; tableName: string; className: string
    fields: Array<{ name: string; type: string; required: boolean; reference?: string; enum?: string[] }>
    description: string
  }>
  suggestedWorkflows: Array<{
    model: string; field: string
    states: Record<string, { label: string; sequence: number; color: string }>
    transitions: Array<{ from: string; to: string; label: string }>
  }>
  suggestedMenus: Array<{ name: string; icon: string; children: Array<{ name: string; model: string }> }>
  suggestedDependencies: string[]
  moduleConfig: { name: string; code: string; category: string; icon: string; color: string; description: string }
  complexity: 'simple' | 'moderate' | 'complex'
  estimatedArtifacts: number
}

const EXAMPLES = [
  { label: 'Inventory Management', prompt: 'I need an inventory management system with products, warehouses, stock locations, and stock movements. Track quantities per location. Support batch and serial number tracking.' },
  { label: 'Helpdesk / Ticketing', prompt: 'Build a helpdesk ticketing system with tickets, categories, SLA tracking, and assignment to agents. Include priority levels and customer satisfaction rating.' },
  { label: 'Fleet Management', prompt: 'Create a fleet management module to track vehicles, drivers, fuel logs, maintenance schedules, and trip records. Include cost tracking per vehicle.' },
  { label: 'Training / LMS', prompt: 'Build a training management system with courses, lessons, enrollments, and certifications. Track progress and completion dates.' },
]

function CoPilotPage({ token }: CoPilotPageProps) {
  const [description, setDescription] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null)
  const [isScaffolding, setIsScaffolding] = useState(false)
  const [scaffoldResult, setScaffoldResult] = useState<{ conversationId?: string; projectId?: string } | null>(null)
  const [expandedModel, setExpandedModel] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const analyze = useCallback(async (overrideDesc?: string) => {
    const desc = overrideDesc || description.trim()
    if (!desc) return
    if (overrideDesc) setDescription(overrideDesc)

    setIsAnalyzing(true)
    setError(null)
    setRecommendation(null)
    setScaffoldResult(null)

    try {
      const res = await fetch('/api/builder/copilot/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ description: desc }),
      })
      const data = await res.json()
      if (data.success) {
        setRecommendation(data.data)
      } else {
        setError(data.error || 'Analysis failed')
      }
    } catch (e: any) {
      setError(e.message || 'Network error')
    } finally {
      setIsAnalyzing(false)
    }
  }, [description, token])

  const scaffold = useCallback(async () => {
    if (!recommendation) return
    setIsScaffolding(true)
    setError(null)

    try {
      const res = await fetch('/api/builder/copilot/scaffold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ recommendation }),
      })
      const data = await res.json()
      if (data.success) {
        setScaffoldResult(data.data)
      } else {
        setError(data.error || 'Scaffolding failed')
      }
    } catch (e: any) {
      setError(e.message || 'Network error')
    } finally {
      setIsScaffolding(false)
    }
  }, [recommendation, token])

  const copyJson = useCallback(async () => {
    if (recommendation) {
      await navigator.clipboard.writeText(JSON.stringify(recommendation, null, 2))
    }
  }, [recommendation])

  const complexityColors = {
    simple: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400',
    moderate: 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400',
    complex: 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400',
  }

  return (
    <div className="flex flex-col h-full bg-background overflow-auto">
      <div className="max-w-4xl mx-auto w-full px-6 py-10 space-y-8">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Brain className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">Co-Pilot</h1>
            <p className="text-sm text-muted-foreground">Describe what you need — get an instant architecture recommendation</p>
          </div>
        </div>

        {/* Input area */}
        <div className="space-y-3">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the module you want to build... e.g., 'I need an inventory management system with products, warehouses, stock movements, and barcode scanning'"
            className="w-full h-32 px-4 py-3 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground/60 resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map(ex => (
                <button
                  key={ex.label}
                  onClick={() => analyze(ex.prompt)}
                  className="px-2.5 py-1 text-xs rounded-lg bg-muted text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  {ex.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => analyze()}
              disabled={!description.trim() || isAnalyzing}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all',
                description.trim() && !isAnalyzing
                  ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm'
                  : 'bg-muted text-muted-foreground cursor-not-allowed'
              )}
            >
              {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Analyze
            </button>
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            {error}
          </div>
        )}

        {/* Recommendation */}
        {recommendation && (
          <div className="space-y-6 animate-fade-in-up">
            {/* Summary bar */}
            <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card">
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-foreground">{recommendation.moduleConfig.name}</h2>
                  <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', complexityColors[recommendation.complexity])}>
                    {recommendation.complexity}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{recommendation.moduleConfig.description}</p>
              </div>
              <div className="flex items-center gap-6 text-sm">
                <div className="text-center">
                  <div className="text-lg font-semibold text-foreground">{recommendation.suggestedModels.length}</div>
                  <div className="text-xs text-muted-foreground">Models</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-foreground">{recommendation.suggestedWorkflows.length}</div>
                  <div className="text-xs text-muted-foreground">Workflows</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-foreground">{recommendation.estimatedArtifacts}</div>
                  <div className="text-xs text-muted-foreground">Files</div>
                </div>
              </div>
            </div>

            {/* Models */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Database className="h-4 w-4 text-primary" /> Suggested Models
              </h3>
              <div className="grid gap-2">
                {recommendation.suggestedModels.map(model => (
                  <div key={model.className} className="rounded-lg border border-border bg-card overflow-hidden">
                    <button
                      onClick={() => setExpandedModel(expandedModel === model.className ? null : model.className)}
                      className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-accent/30 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Boxes className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <span className="text-sm font-medium text-foreground">{model.className}</span>
                          <span className="text-xs text-muted-foreground ml-2">({model.tableName})</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{model.fields.length} fields</span>
                        {expandedModel === model.className ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </div>
                    </button>
                    {expandedModel === model.className && (
                      <div className="px-4 pb-3 border-t border-border/50">
                        <p className="text-xs text-muted-foreground py-2">{model.description}</p>
                        <div className="grid grid-cols-2 gap-1">
                          {model.fields.map(f => (
                            <div key={f.name} className="flex items-center gap-2 text-xs py-1">
                              <span className="font-medium text-foreground">{f.name}</span>
                              <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{f.type}</span>
                              {f.required && <span className="text-destructive">*</span>}
                              {f.reference && <span className="text-primary">-&gt; {f.reference}</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Workflows */}
            {recommendation.suggestedWorkflows.length > 0 && (
              <div className="space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <GitBranch className="h-4 w-4 text-primary" /> Suggested Workflows
                </h3>
                {recommendation.suggestedWorkflows.map((wf, i) => (
                  <div key={i} className="px-4 py-3 rounded-lg border border-border bg-card">
                    <div className="text-sm font-medium text-foreground mb-2">{wf.model} ({wf.field})</div>
                    <div className="flex items-center flex-wrap gap-1.5">
                      {Object.entries(wf.states)
                        .sort(([, a], [, b]) => a.sequence - b.sequence)
                        .map(([key, state], idx) => (
                          <React.Fragment key={key}>
                            {idx > 0 && <ArrowRight className="h-3 w-3 text-muted-foreground/40" />}
                            <span
                              className="px-2 py-0.5 rounded-full text-xs font-medium text-white"
                              style={{ backgroundColor: state.color }}
                            >
                              {state.label}
                            </span>
                          </React.Fragment>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Menus */}
            {recommendation.suggestedMenus.length > 0 && (
              <div className="space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Menu className="h-4 w-4 text-primary" /> Suggested Navigation
                </h3>
                {recommendation.suggestedMenus.map((menu, i) => (
                  <div key={i} className="px-4 py-3 rounded-lg border border-border bg-card">
                    <div className="text-sm font-medium text-foreground mb-1">{menu.name}</div>
                    <div className="flex flex-wrap gap-2">
                      {menu.children.map(c => (
                        <span key={c.model} className="px-2 py-0.5 rounded bg-muted text-xs text-muted-foreground">
                          {c.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={scaffold}
                disabled={isScaffolding}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 shadow-sm transition-all active:scale-95"
              >
                {isScaffolding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Package className="h-4 w-4" />}
                Scaffold Project
              </button>
              <button
                onClick={copyJson}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-card text-sm text-foreground hover:bg-accent transition-colors"
              >
                <Copy className="h-4 w-4" />
                Copy JSON
              </button>
            </div>

            {scaffoldResult && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 text-sm">
                <CheckCircle2 className="h-4 w-4" />
                Project scaffolded! Open the AI Builder to continue building with your Co-Pilot recommendations.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default CoPilotPage
