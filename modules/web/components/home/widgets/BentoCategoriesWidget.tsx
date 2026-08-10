/**
 * BentoCategoriesWidget — non-uniform grid of app category groups.
 *
 * Reads from the navigation store, groups installed apps by category,
 * and renders the result as a bento grid where the first group is a
 * hero (2x2) and the second is tall (1x2). Submodules (codes with `.`)
 * are hidden — they appear inside their parent app's menu.
 *
 * A layout can pass `categoryOrder: ['Finance', 'Operations']` to pin
 * a specific order or `hideCategories: ['Marketing']` to omit some.
 * Falls back to "biggest first" otherwise.
 */
import React, { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, LayoutGrid } from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import { useNavigationStore, type AppItem } from '@/stores/navigation'
import { cn } from '@/lib/utils'
import type { HomeWidgetProps } from '@/core/HomeRegistry'
import {
  useAppCategories,
  systemCategoryCodes,
  hiddenCategoryCodes,
  categoryMetaByCode,
} from '@/hooks/useAppCategories'

// Visual fallback for categories that haven't loaded yet or are missing
// from the seeded palette. Admin edits via the AppCategory model take
// precedence over both fallbacks.
const FALLBACK_META = { icon: 'layout-grid', color: '#6366f1', hue: 'from-primary/10 to-primary/0' }
const SYSTEM_FALLBACK_META = { icon: 'shield', color: '#475569', hue: 'from-slate-500/10 to-slate-500/0' }

function getIcon(name?: string): React.ElementType {
  if (!name) return LucideIcons.Box
  const pascal = name.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  return (LucideIcons as any)[pascal] || LucideIcons.Box
}

// Tile size — admin-set `span` on `app_categories` wins; otherwise the
// legacy index rule applies (first = 2×2, second = 1×2, rest = 1×1).
// See useAppCategories / AppCategory.model.ts.
function tileSpan(index: number, span?: 'hero' | 'tall' | 'normal' | 'auto'): string {
  if (span === 'hero')   return 'md:col-span-2 md:row-span-2'
  if (span === 'tall')   return 'md:row-span-2'
  if (span === 'normal') return ''
  if (index === 0) return 'md:col-span-2 md:row-span-2'
  if (index === 1) return 'md:row-span-2'
  return ''
}

interface Group {
  key: string
  label: string
  icon: string
  color: string
  hue: string
  apps: AppItem[]
  isSystem: boolean
  span?: 'hero' | 'tall' | 'normal' | 'auto'
}

export interface BentoCategoriesConfig {
  /** Explicit category order — first wins as the hero tile. */
  categoryOrder?: string[]
  /** Categories to omit entirely. */
  hideCategories?: string[]
  /** Categories to fold under "System & Tools". Defaults to admin/tech/tools. */
  collapseAsSystem?: string[]
  /** Click handler that drills into a category. Provided by the parent
   *  layout — the widget itself is stateless. */
  onSelect?: (categoryKey: string) => void
  /** Click handler when the user picks an app from the hero tile's
   *  hover-expanded list. */
  onAppSelect?: (code: string) => void
}

export const BentoCategoriesWidget: React.FC<HomeWidgetProps> = ({ config }) => {
  const apps = useNavigationStore((s) => s.apps)
  const navigateToApp = useNavigationStore((s) => s.navigateToApp)
  const { categories } = useAppCategories()
  const c = (config || {}) as BentoCategoriesConfig

  const groups: Group[] = useMemo(() => {
    // Admin-controlled categorisation comes from the AppCategory table.
    // Layout-level overrides (collapseAsSystem / hideCategories) still
    // win when the host explicitly passes them, so a dashboard can
    // pin its own taxonomy without touching the global setup.
    const systemSet = c.collapseAsSystem?.length
      ? new Set(c.collapseAsSystem)
      : systemCategoryCodes(categories)
    const hideSet = new Set([
      ...hiddenCategoryCodes(categories),
      ...(c.hideCategories ?? []),
    ])
    const meta = categoryMetaByCode(categories)

    // Include dotted-code submodules (hrms.employees, finance.@accounting,
    // operations.inventory, …) — they're first-class launchable apps
    // whose code carries a namespace prefix, not internal helpers. Without
    // this the "Human Resources" tile counted 0 apps and never rendered.
    const topLevel = apps.filter((a) => a.status === 'active')
    const byCategory = new Map<string, AppItem[]>()
    for (const a of topLevel) {
      const cat = a.category || 'Other'
      if (hideSet.has(cat)) continue
      const list = byCategory.get(cat) ?? []
      list.push(a)
      byCategory.set(cat, list)
    }
    const systemApps: AppItem[] = []
    const result: Group[] = []
    for (const [cat, list] of byCategory) {
      if (systemSet.has(cat)) { systemApps.push(...list); continue }
      const m = meta.get(cat)
      result.push({
        key: cat,
        label: m?.name || cat,
        icon: m?.icon || FALLBACK_META.icon,
        color: m?.color || list[0]?.color || FALLBACK_META.color,
        hue: m?.hue || FALLBACK_META.hue,
        apps: list,
        isSystem: false,
        span: m?.span,
      })
    }
    if (systemApps.length) {
      const sysMeta = categories.find((cc) => cc.kind === 'system')
      result.push({
        key: 'System',
        label: 'System & Tools',
        icon: sysMeta?.icon || SYSTEM_FALLBACK_META.icon,
        color: sysMeta?.color || SYSTEM_FALLBACK_META.color,
        hue: sysMeta?.hue || SYSTEM_FALLBACK_META.hue,
        apps: systemApps,
        isSystem: true,
        span: sysMeta?.span ?? 'auto',
      })
    }
    // Explicit order if given, else admin sequence + biggest first.
    if (c.categoryOrder?.length) {
      const orderMap = new Map(c.categoryOrder.map((k, i) => [k, i]))
      result.sort((a, b) => {
        const ai = orderMap.get(a.key) ?? Number.MAX_SAFE_INTEGER
        const bi = orderMap.get(b.key) ?? Number.MAX_SAFE_INTEGER
        if (ai !== bi) return ai - bi
        return b.apps.length - a.apps.length
      })
    } else {
      result.sort((a, b) => {
        if (a.isSystem !== b.isSystem) return a.isSystem ? 1 : -1
        const aSeq = meta.get(a.key)?.sequence ?? 100
        const bSeq = meta.get(b.key)?.sequence ?? 100
        if (aSeq !== bSeq) return aSeq - bSeq
        return b.apps.length - a.apps.length
      })
    }
    return result
  }, [apps, categories, c.categoryOrder, c.hideCategories, c.collapseAsSystem])

  const handleSelect = c.onSelect ?? ((_k: string) => {})
  const handleAppSelect = c.onAppSelect ?? ((code: string) => navigateToApp(code))

  if (groups.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-muted-foreground">
        <LayoutGrid className="h-10 w-10 opacity-30" />
        <p className="text-base font-medium">No apps installed yet</p>
      </div>
    )
  }

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.1 } } }}
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4 auto-rows-[160px]"
    >
      {groups.map((g, i) => (
        <BentoTile
          key={g.key}
          group={g}
          index={i}
          onClick={() => handleSelect(g.key)}
          onAppClick={handleAppSelect}
        />
      ))}
    </motion.div>
  )
}

function BentoTile({
  group, index, onClick, onAppClick,
}: {
  group: Group
  index: number
  onClick: () => void
  onAppClick: (code: string) => void
}) {
  const Icon = getIcon(group.icon)
  // Hero treatment keyed off the resolved span so visuals match the
  // admin-set grid size (see tileSpan).
  const isHero = group.span === 'hero' || ((!group.span || group.span === 'auto') && index === 0)
  const [hovered, setHovered] = useState(false)

  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        'group relative overflow-hidden rounded-2xl border border-border/60 bg-card cursor-pointer',
        'shadow-xs hover:shadow-lg transition-shadow duration-300',
        tileSpan(index, group.span),
      )}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
      aria-label={`${group.label} — ${group.apps.length} apps`}
    >
      <div className={cn('absolute inset-0 bg-gradient-to-br opacity-60 transition-opacity duration-300 group-hover:opacity-100', group.hue)} />
      <motion.div
        animate={hovered ? { opacity: 0.5, scale: 1.2 } : { opacity: 0.25, scale: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="absolute -top-12 -end-12 h-44 w-44 rounded-full blur-3xl pointer-events-none"
        style={{ backgroundColor: group.color }}
      />
      <div className="relative h-full flex flex-col justify-between p-5">
        <div className="flex items-start justify-between">
          <motion.div
            whileHover={{ scale: 1.05, rotate: -2 }}
            transition={{ type: 'spring', stiffness: 300, damping: 18 }}
            className={cn('flex items-center justify-center rounded-xl shadow-sm', isHero ? 'h-12 w-12' : 'h-10 w-10')}
            style={{ backgroundColor: group.color }}
          >
            <Icon className={cn(isHero ? 'h-6 w-6' : 'h-5 w-5', 'text-white')} />
          </motion.div>
          <motion.div animate={hovered ? { x: 0, opacity: 1 } : { x: -4, opacity: 0 }} transition={{ duration: 0.2 }} className="text-muted-foreground">
            <ArrowRight className="h-4 w-4" />
          </motion.div>
        </div>
        <div className="space-y-0.5 mt-auto">
          <h3 className={cn('font-semibold tracking-tight', isHero ? 'text-lg' : 'text-sm')}>{group.label}</h3>
          <p className="text-[11px] text-muted-foreground">
            {group.apps.length} {group.apps.length === 1 ? 'app' : 'apps'}
          </p>
        </div>
        <div className="mt-3">
          <AnimatePresence initial={false}>
            {hovered && isHero ? (
              <motion.div
                key="hero-list"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-2 gap-1.5"
              >
                {group.apps.slice(0, 6).map((a) => {
                  const AppIcon = getIcon(a.icon)
                  return (
                    <button
                      key={a.id}
                      onClick={(e) => { e.stopPropagation(); onAppClick(a.code) }}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-background/40 hover:bg-background/80 border border-border/40 text-xs text-start transition-colors"
                    >
                      <span className="h-5 w-5 flex items-center justify-center rounded-md shrink-0" style={{ backgroundColor: a.color || group.color }}>
                        <AppIcon className="h-3 w-3 text-white" />
                      </span>
                      <span className="truncate">{a.name}</span>
                    </button>
                  )
                })}
              </motion.div>
            ) : (
              <motion.div key="icon-row" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex -space-x-1.5">
                {group.apps.slice(0, 4).map((a, i) => {
                  const AppIcon = getIcon(a.icon)
                  return (
                    <motion.div
                      key={a.id}
                      animate={hovered ? { y: -2 } : { y: 0 }}
                      transition={{ delay: i * 0.03, duration: 0.18 }}
                      className="h-6 w-6 rounded-md border-2 border-card flex items-center justify-center"
                      style={{ backgroundColor: a.color || group.color }}
                      title={a.name}
                    >
                      <AppIcon className="h-3 w-3 text-white" />
                    </motion.div>
                  )
                })}
                {group.apps.length > 4 && (
                  <div className="h-6 w-6 rounded-md border-2 border-card bg-muted flex items-center justify-center text-[9px] font-medium text-muted-foreground">
                    +{group.apps.length - 4}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  )
}
