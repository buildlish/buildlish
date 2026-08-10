import React, { useEffect, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Sparkles, Info, AlertTriangle, TrendingUp, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { gatherFacts, summarize, type Insight, type InsightCategory } from './aiInsights'
import type { SchemaAnalysis } from './modelSchemaAnalyzer'
import type { Domain } from '@/lib/domain'

interface Props {
  analysis: SchemaAnalysis
  domain: Domain
  token: string
  refreshKey: number
}

const CATEGORY_META: Record<InsightCategory, {
  icon: React.ComponentType<any>
  label: string
  accent: string         // border + icon colour
  background: string     // pill background
}> = {
  info: {
    icon: Info, label: 'Info',
    accent: 'border-blue-500/30 text-blue-600 dark:text-blue-400',
    background: 'bg-blue-500/10',
  },
  opportunity: {
    icon: TrendingUp, label: 'Opportunity',
    accent: 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400',
    background: 'bg-emerald-500/10',
  },
  warning: {
    icon: AlertTriangle, label: 'Watch',
    accent: 'border-amber-500/30 text-amber-600 dark:text-amber-400',
    background: 'bg-amber-500/10',
  },
  risk: {
    icon: ShieldAlert, label: 'Risk',
    accent: 'border-red-500/30 text-red-600 dark:text-red-400',
    background: 'bg-red-500/10',
  },
}

/**
 * AiInsightsPanel — the "AI-Powered Insights & Recommendations" block
 * (Maqsam-style). Reads a schema analysis, runs the aggregate queries
 * via `gatherFacts`, summarises with rule-based heuristics, and renders
 * each insight as a coloured callout with an optional recommendation.
 *
 * When an LLM is wired in later, the only thing that changes is the
 * call between `gatherFacts` and `summarize` — the UI shape stays the
 * same so we don't pay a re-render cost on the migration.
 */
export const AiInsightsPanel: React.FC<Props> = ({ analysis, domain, token, refreshKey }) => {
  const [insights, setInsights] = useState<Insight[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    gatherFacts(analysis, { token, domain: domain as any[] })
      .then(facts => {
        if (cancelled) return
        setInsights(summarize(analysis, facts))
      })
      .catch(() => {
        if (!cancelled) setInsights([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [analysis, JSON.stringify(domain), token, refreshKey])

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-background to-background">
      <CardContent className="p-5">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="rounded-md bg-primary/10 p-1.5">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <h3 className="text-base font-semibold">AI-Powered Insights & Recommendations</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Automated analysis and actionable recommendations
        </p>

        {loading && (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full rounded-md" />
            <Skeleton className="h-12 w-full rounded-md" />
            <Skeleton className="h-12 w-3/4 rounded-md" />
          </div>
        )}

        {!loading && insights && insights.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nothing surprising right now — the metrics look healthy.
          </p>
        )}

        {!loading && insights && insights.length > 0 && (
          <div className="space-y-2">
            {insights.map(insight => {
              const meta = CATEGORY_META[insight.category]
              const Icon = meta.icon
              return (
                <div
                  key={insight.id}
                  className={cn('rounded-lg border p-3 flex items-start gap-3', meta.accent, meta.background)}
                >
                  <Icon className={cn('h-4 w-4 mt-0.5 shrink-0', meta.accent.replace('border-', 'text-').split(' ').filter(c => c.startsWith('text-')).join(' '))} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{insight.title}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">{insight.body}</p>
                    {insight.recommendation && (
                      <p className="text-xs text-foreground/80 mt-1.5 italic">
                        💡 {insight.recommendation}
                      </p>
                    )}
                  </div>
                  {insight.metric && (
                    <div className="text-end shrink-0">
                      <p className="text-lg font-bold tabular-nums leading-none">{insight.metric.value}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{insight.metric.label}</p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
