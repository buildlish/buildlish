import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Skeleton } from '@/components/ui/skeleton'
import { modelToEndpoint } from '@/lib/utils'
import { getActionIcon } from './ActionToolbar'
import { DomainEngine, type Domain } from '@/lib/domain'
import { useTranslation } from '@/lib/i18n'

export interface SmartButtonDefinition {
  /** Display label (e.g., "Invoices") */
  label: string
  /** Lucide icon name */
  icon?: string
  /** Related model to count/open (table name) */
  model: string
  /** Domain filter with record interpolation — e.g., [['orderId', '=', '{id}']] */
  domain: Domain
  /** View type to open (default: 'list') */
  viewType?: string
  /** Color accent */
  color?: string
}

interface SmartButtonsProps {
  buttons: SmartButtonDefinition[]
  record: Record<string, any>
  token: string
  onNavigate?: (model: string, domain: Domain, viewType?: string) => void
  /** Change this value to force a re-fetch of counts (e.g. after an action) */
  refreshKey?: number
}

/**
 * SmartButtons — stat buttons showing related record counts in the form header.
 *
 * ┌─────────────┐ ┌──────────────┐ ┌────────────┐
 * │     5       │ │     3        │ │     2      │
 * │  Invoices   │ │  Deliveries  │ │  Payments  │
 * └─────────────┘ └──────────────┘ └────────────┘
 *
 * Each button fetches the count of related records and navigates
 * to a filtered list view on click.
 */
export const SmartButtons: React.FC<SmartButtonsProps> = ({
  buttons,
  record,
  token,
  onNavigate,
  refreshKey,
}) => {
  const { t } = useTranslation()
  const [counts, setCounts] = useState<Record<number, number | null>>({})

  useEffect(() => {
    if (!record?.id || buttons.length === 0) return
    let cancelled = false

    const fetchCounts = async () => {
      const results: Record<number, number | null> = {}
      await Promise.all(
        buttons.map(async (btn, idx) => {
          try {
            const endpoint = modelToEndpoint(btn.model)
            const resolvedDomain = DomainEngine.interpolate(btn.domain, record)
            const domainParam = encodeURIComponent(JSON.stringify(resolvedDomain))
            const res = await fetch(
              `/api/v1/${endpoint}?limit=1&domain=${domainParam}`,
              { headers: { 'Authorization': `Bearer ${token}` } }
            )
            if (res.ok) {
              const data = await res.json()
              results[idx] = data.meta?.total ?? data.total ?? 0
            } else {
              results[idx] = 0
            }
          } catch {
            results[idx] = 0
          }
        })
      )
      if (!cancelled) setCounts(results)
    }

    fetchCounts()
    return () => { cancelled = true }
  }, [record?.id, buttons, token, refreshKey])

  if (buttons.length === 0) return null

  const handleClick = (btn: SmartButtonDefinition) => {
    if (!onNavigate) return
    const resolvedDomain = DomainEngine.interpolate(btn.domain, record)
    onNavigate(btn.model, resolvedDomain, btn.viewType || 'list')
  }

  return (
    <TooltipProvider>
      <div className="flex items-center gap-2 flex-wrap">
        {buttons.map((btn, idx) => {
          const count = counts[idx]
          const Icon = btn.icon ? getActionIcon(btn.icon) : null

          return (
            <Tooltip key={idx}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="flex flex-col items-center gap-0.5 h-auto py-2 px-4 min-w-[80px] bg-muted/50 hover:bg-muted"
                  onClick={() => handleClick(btn)}
                  style={btn.color ? { borderColor: btn.color, color: btn.color } : undefined}
                >
                  <span className="flex items-center gap-1.5 text-base font-semibold">
                    {Icon && <Icon className="h-4 w-4" />}
                    {count === null ? (
                      <Skeleton className="h-5 w-6 inline-block" />
                    ) : (
                      count
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground font-normal">
                    {t(btn.label)}
                  </span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t(btn.label)}</p>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
    </TooltipProvider>
  )
}
