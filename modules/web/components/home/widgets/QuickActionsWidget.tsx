/**
 * QuickActionsWidget — chips for common deep links.
 *
 * Opt-in: a layout passes `apps: ['invoicing', 'sales', 'leads']` to
 * surface chips for those apps. With no config, the widget renders
 * nothing — we deliberately do NOT auto-pick from a hardcoded shortlist
 * because "Contacts / Products / Accounting" suggested apps the tenant
 * may not even have installed, which read as broken hardcoded chrome
 * rather than the operator-curated shortcuts they were meant to be.
 */
import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useNavigationStore, type AppItem } from '@/stores/navigation'
import type { HomeWidgetProps } from '@/core/HomeRegistry'

export interface QuickActionsConfig {
  /** Explicit list of app codes to surface as chips. Required — without
   *  this the widget renders nothing. */
  apps?: string[]
  /** Max chips to show. Default 3. */
  max?: number
  /** Override the leading label ("Quick"). */
  label?: string
}

export const QuickActionsWidget: React.FC<HomeWidgetProps> = ({ config }) => {
  const apps = useNavigationStore((s) => s.apps)
  const navigateToApp = useNavigationStore((s) => s.navigateToApp)
  const c = (config || {}) as QuickActionsConfig
  const max = c.max ?? 3

  const picks = useMemo<AppItem[]>(() => {
    if (!c.apps?.length) return []
    const live = apps.filter((a) => a.status === 'active')
    const out: AppItem[] = []
    for (const code of c.apps) {
      const found = live.find((a) => a.code === code)
      if (found && !out.includes(found)) out.push(found)
      if (out.length >= max) break
    }
    return out
  }, [apps, c.apps, max])

  if (picks.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2 mt-4">
      <span className="text-xs uppercase tracking-wider text-muted-foreground/70 me-1">
        {c.label ?? 'Quick'}
      </span>
      {picks.map((app, i) => (
        <motion.button
          key={app.id}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 + i * 0.04, duration: 0.25 }}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => navigateToApp(app.code)}
          className="inline-flex items-center gap-1.5 h-8 ps-1.5 pe-3 rounded-full border border-border/60 bg-card hover:bg-accent transition-colors text-xs font-medium"
        >
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full"
            style={{ backgroundColor: app.color || 'hsl(var(--primary))' }}
          >
            <Plus className="h-3 w-3 text-white" />
          </span>
          {app.name}
        </motion.button>
      ))}
    </div>
  )
}
