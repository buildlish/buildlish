/**
 * QuickActionsWidget — chips for common deep links.
 *
 * By default it auto-picks the first 3 installed apps from a preferred
 * shortlist (Invoicing, Contacts, Products, …). A layout can override
 * by passing `apps: ['invoicing', 'sales', 'leads']` — supporting both
 * fully dynamic (auto-pick) and fully explicit (operator-chosen).
 */
import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useNavigationStore, type AppItem } from '@/stores/navigation'
import type { HomeWidgetProps } from '@/core/HomeRegistry'

const PREFERRED_AUTO_PICK = ['invoicing', 'contacts', 'products', 'accounting', 'operations']

export interface QuickActionsConfig {
  /** Override auto-pick — explicit list of app codes. */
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
    const live = apps.filter((a) => a.status === 'active')
    const order = c.apps?.length ? c.apps : PREFERRED_AUTO_PICK
    const out: AppItem[] = []
    for (const code of order) {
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
