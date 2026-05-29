/**
 * RecentAppsWidget — small horizontal rail of recently opened apps.
 *
 * "Recently opened" is sourced from localStorage (`home.recent_apps`)
 * — incremented whenever navigateToApp fires (see useNavigationStore).
 * If no recent history exists yet, the widget hides (no value in
 * showing an empty rail) so it doesn't take up vertical space.
 *
 * A future iteration can replace localStorage with a server-side
 * UserPreference key so recents follow the user across devices.
 */
import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import * as LucideIcons from 'lucide-react'
import { useNavigationStore, type AppItem } from '@/stores/navigation'
import type { HomeWidgetProps } from '@/core/HomeRegistry'

const STORAGE_KEY = 'home.recent_apps'
const MAX_RECENT = 6

function getIcon(name?: string): React.ElementType {
  if (!name) return LucideIcons.Box
  const pascal = name.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  return (LucideIcons as any)[pascal] || LucideIcons.Box
}

export interface RecentAppsConfig {
  /** Override the leading label. */
  label?: string
  /** Maximum apps to show. */
  max?: number
}

export const RecentAppsWidget: React.FC<HomeWidgetProps> = ({ config }) => {
  const apps = useNavigationStore((s) => s.apps)
  const activeAppCode = useNavigationStore((s) => s.activeAppCode)
  const navigateToApp = useNavigationStore((s) => s.navigateToApp)
  const c = (config || {}) as RecentAppsConfig
  const max = c.max ?? MAX_RECENT

  const [codes, setCodes] = useState<string[]>([])

  // Read recent list on mount + whenever a new app becomes active.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      const list: string[] = raw ? JSON.parse(raw) : []
      setCodes(Array.isArray(list) ? list : [])
    } catch { setCodes([]) }
  }, [])

  useEffect(() => {
    if (!activeAppCode) return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      const prev: string[] = raw ? JSON.parse(raw) : []
      const next = [activeAppCode, ...prev.filter((c) => c !== activeAppCode)].slice(0, max)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setCodes(next)
    } catch {}
  }, [activeAppCode, max])

  const items: AppItem[] = codes
    .map((code) => apps.find((a) => a.code === code))
    .filter((a): a is AppItem => !!a && a.status === 'active')
    .slice(0, max)

  if (items.length === 0) return null

  return (
    <div className="flex items-center gap-2 mt-6">
      <span className="text-xs uppercase tracking-wider text-muted-foreground/70 me-1">
        {c.label ?? 'Recent'}
      </span>
      {items.map((app, i) => {
        const Icon = getIcon(app.icon)
        return (
          <motion.button
            key={app.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.05 + i * 0.03, duration: 0.2 }}
            whileHover={{ scale: 1.1, y: -2 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigateToApp(app.code)}
            className="relative flex h-8 w-8 items-center justify-center rounded-lg shadow-xs"
            style={{ backgroundColor: app.color || 'hsl(var(--primary))' }}
            title={app.name}
            aria-label={`Recent: ${app.name}`}
          >
            <Icon className="h-4 w-4 text-white" />
          </motion.button>
        )
      })}
    </div>
  )
}
