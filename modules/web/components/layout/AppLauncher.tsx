/**
 * AppLauncher — bento-grid home screen with command-first interaction.
 *
 * The goal is to differentiate from the generic SaaS card grid look.
 *
 *   ┌──────────────────────────────────────────────────────────────┐
 *   │  Good morning, Yahya                                         │
 *   │  ╭────────────────────────────────────────────╮              │
 *   │  │ ▶ What would you like to do?                │              │
 *   │  ╰────────────────────────────────────────────╯              │
 *   │  [ + New invoice ] [ + New contact ] [ Sales pipeline ]      │
 *   ├──────────────────────────────────────────────────────────────┤
 *   │  ┌──────────────┐ ┌────────┐ ┌────────┐                      │
 *   │  │   HERO       │ │ Finance│ │  Mktg  │                      │
 *   │  │  Today: …    │ ├────────┤ ├────────┤                      │
 *   │  │              │ │ Ops    │ │  Comm  │                      │
 *   │  └──────────────┘ └────────┘ └────────┘                      │
 *   │  ┌────────┐ ┌────────┐ ┌──────────────┐                      │
 *   │  │ Sales  │ │ Web    │ │  System+Tools│                      │
 *   │  └────────┘ └────────┘ └──────────────┘                      │
 *   └──────────────────────────────────────────────────────────────┘
 *
 * Submodules (codes with `.`) are hidden from the home screen — they
 * appear inside their parent app's menu. Search at the top is global
 * and flattens everything.
 */
import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { useNavigationStore, type AppItem } from '@/stores/navigation'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Search, GripVertical, ArrowLeft, LayoutGrid, ArrowRight, Plus, Command } from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import { useTranslation } from '@/lib/i18n'
import { useCurrentUser } from '@/core/AppContext'
import { useBrand } from '@/core/BrandContext'
import {
  useAppCategories,
  systemCategoryCodes,
  hiddenCategoryCodes,
  categoryMetaByCode,
} from '@/hooks/useAppCategories'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'

interface AppLauncherProps { token: string }

function getIconComponent(iconName?: string): React.ElementType {
  if (!iconName) return LucideIcons.Box
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || LucideIcons.Box
}

// Categorisation is now data-driven — see `useAppCategories()` and the
// `app_categories` table. The previous hardcoded SYSTEM_CATEGORIES set
// and CATEGORY_META map were duplicated across three files and could
// only be changed by editing source. Admins now flip a category between
// 'workspace' / 'system' / 'hidden' from the UI, and the palette
// (icon / color / hue) comes from the row.

// Fallback palette for any category that hasn't been seeded yet (race
// between first boot and first launcher render).
const FALLBACK_META = { icon: 'layout-grid', color: '#6366f1', hue: 'from-primary/10 to-primary/0' }
const SYSTEM_FALLBACK_META = { icon: 'shield', color: '#475569', hue: 'from-slate-500/10 to-slate-500/0' }

// Bento sizing — per-category admin override wins, otherwise we fall
// back to the legacy index rule (first = 2×2 hero, second = 1×2 tall,
// rest = 1×1). Admins flip a category's `span` column on
// `app_categories` to pin a layout decision (e.g. always make Finance
// the hero, regardless of how many modules each category has).
function tileSpan(index: number, span?: 'hero' | 'tall' | 'normal' | 'auto'): string {
  if (span === 'hero')   return 'md:col-span-2 md:row-span-2'
  if (span === 'tall')   return 'md:row-span-2'
  if (span === 'normal') return ''
  // span === 'auto' or undefined → use the index rule.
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
  /** Admin-set tile size; 'auto' means the legacy index rule applies. */
  span?: 'hero' | 'tall' | 'normal' | 'auto'
}

function isSubmodule(app: AppItem): boolean { return app.code.includes('.') }

/** Time-of-day greeting → translation key. Display strings live in
 *  modules/base/i18n/<locale>.ts. Keep buckets aligned with
 *  HeroWidget.greetingKey. */
function greetingKey(): string {
  const h = new Date().getHours()
  if (h < 5)  return 'base.home.greeting.late_night'
  if (h < 12) return 'base.home.greeting.morning'
  if (h < 17) return 'base.home.greeting.afternoon'
  if (h < 22) return 'base.home.greeting.evening'
  return 'base.home.greeting.late_evening'
}

function interpolate(s: string, vars: { brand: string; name: string }): string {
  return s.replace('{brand}', vars.brand).replace('{name}', vars.name)
}

export const AppLauncher: React.FC<AppLauncherProps> = ({ token }) => {
  const { t } = useTranslation()
  const user = useCurrentUser()
  const { brand } = useBrand()

  const appName = (app: AppItem) => {
    const key = `${app.code}.app.name`
    const result = t(key)
    return result === 'name' ? app.name : result
  }

  const [search, setSearch] = useState('')
  const [activeGroup, setActiveGroup] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const apps = useNavigationStore((s) => s.apps)
  const setApps = useNavigationStore((s) => s.setApps)
  const navigateToApp = useNavigationStore((s) => s.navigateToApp)

  // ⌘K / Ctrl-K focuses the search input — a small detail that signals
  // "this is a serious tool" to anyone who's used Linear, Notion, etc.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (apps.length > 0) { setLoading(false); return }
    const fetchApps = async (retries = 8) => {
      try {
        // `application=true` is the Odoo-style explicit flag for "this
        // module shows in the App Launcher" — derived from the manifest's
        // `application` field (or `app` block presence) by the ModuleLoader.
        // `hidden=false` is the per-module admin opt-out — set in the DB to
        // suppress an app without touching its manifest.
        const domain = JSON.stringify([
          ['status', '=', 'installed'],
          ['isActive', '=', true],
          ['application', '=', true],
          ['hidden', '=', false],
        ])
        const response = await fetch(`/api/v1/modules?limit=100&domain=${encodeURIComponent(domain)}`, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        })
        if ((response.status === 503 || response.status === 404) && retries > 0) {
          setTimeout(() => fetchApps(retries - 1), 3000); return
        }
        if (response.ok) {
          const result = await response.json()
          const appData: AppItem[] = (result.data || []).map((a: any) => ({
            id: a.id, name: a.name, code: a.code, description: a.description,
            icon: a.icon, color: a.color, category: a.category, module: a.code,
            sequence: a.sequence || 10, status: 'active',
          }))
          appData.sort((a, b) => a.sequence - b.sequence)
          setApps(appData)
        }
      } catch {
        if (retries > 0) { setTimeout(() => fetchApps(retries - 1), 3000); return }
      } finally { setLoading(false) }
    }
    fetchApps()
  }, [token, apps.length, setApps])

  // ── Group ────────────────────────────────────────────────────────
  const { categories } = useAppCategories()
  const activeApps = useMemo(() => apps.filter((a) => a.status === 'active'), [apps])
  const topLevelApps = useMemo(() => activeApps.filter((a) => !isSubmodule(a)), [activeApps])

  const groups: Group[] = useMemo(() => {
    const systemSet = systemCategoryCodes(categories)
    const hiddenSet = hiddenCategoryCodes(categories)
    const meta = categoryMetaByCode(categories)

    const byCategory = new Map<string, AppItem[]>()
    for (const a of topLevelApps) {
      const cat = a.category || 'Other'
      if (hiddenSet.has(cat)) continue // admin-hidden category
      const bucket = byCategory.get(cat) ?? []
      bucket.push(a)
      byCategory.set(cat, bucket)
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
      // Borrow visuals from the first system-kind category's metadata
      // if present; fall back to the slate System palette.
      const sysMeta = categories.find((c) => c.kind === 'system')
      result.push({
        key: 'System',
        label: 'System & Tools',
        icon: sysMeta?.icon || SYSTEM_FALLBACK_META.icon,
        color: sysMeta?.color || SYSTEM_FALLBACK_META.color,
        hue: sysMeta?.hue || SYSTEM_FALLBACK_META.hue,
        apps: systemApps,
        isSystem: true,
        // 'auto' so the folded system tile keeps its end-of-grid look
        // unless an admin explicitly bumps a system category to 'hero'.
        span: sysMeta?.span ?? 'auto',
      })
    }
    result.sort((a, b) => {
      if (a.isSystem !== b.isSystem) return a.isSystem ? 1 : -1
      const aSeq = meta.get(a.key)?.sequence ?? 100
      const bSeq = meta.get(b.key)?.sequence ?? 100
      if (aSeq !== bSeq) return aSeq - bSeq
      return b.apps.length - a.apps.length
    })
    return result
  }, [topLevelApps, categories])

  // ── Search ───────────────────────────────────────────────────────
  const searchResults = useMemo(() => {
    if (!search.trim()) return null
    const q = search.toLowerCase()
    return activeApps.filter((a) =>
      appName(a).toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      a.code.toLowerCase().includes(q) ||
      a.category?.toLowerCase().includes(q),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, activeApps])

  // ── Quick actions — first few apps as one-click deep links ──────
  const quickActions = useMemo(() => {
    // Pick a handful of high-signal apps for one-click chips. Tries
    // each preferred code in order and falls back to whatever's
    // available so installs missing some apps still show something.
    const preferred = ['invoicing', 'contacts', 'products', 'accounting', 'operations']
    const picks: AppItem[] = []
    for (const code of preferred) {
      const found = topLevelApps.find((a) => a.code === code)
      if (found && !picks.includes(found)) picks.push(found)
      if (picks.length >= 3) break
    }
    return picks
  }, [topLevelApps])

  // ── Drag reorder inside a drilled group ─────────────────────────
  const onDragEnd = useCallback((result: DropResult) => {
    if (!result.destination || result.source.index === result.destination.index) return
    if (search || !activeGroup) return
    const groupApps = groups.find((g) => g.key === activeGroup)?.apps ?? []
    const reordered = Array.from(groupApps)
    const [moved] = reordered.splice(result.source.index, 1)
    if (!moved) return
    reordered.splice(result.destination.index, 0, moved)
    const updated = reordered.map((app, idx) => ({ ...app, sequence: (idx + 1) * 10 }))
    const others = apps.filter((a) => !groupApps.some((g) => g.id === a.id))
    setApps([...updated, ...others])
    for (const app of updated) {
      fetch(`/api/v1/modules/${app.id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sequence: app.sequence }),
      }).catch(() => {})
    }
  }, [activeGroup, groups, apps, search, token, setApps])

  if (loading) {
    return (
      <div className="flex flex-col items-center min-h-full bg-background px-6 md:px-12 py-12">
        <Skeleton className="h-12 w-full max-w-2xl mb-8" />
        <div className="w-full max-w-6xl grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 auto-rows-[160px]">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className={cn('rounded-2xl', i === 0 && 'md:col-span-2 md:row-span-2', i === 1 && 'md:row-span-2')} />
          ))}
        </div>
      </div>
    )
  }

  const inDrillView = !!activeGroup && !search.trim()
  const drilled = inDrillView ? groups.find((g) => g.key === activeGroup) : null
  const firstName = (user?.firstName || user?.displayName || user?.username || '').split(' ')[0] || ''

  // Two layers: brand override (per-tenant) → translation. English
  // defaults live in modules/base/i18n/en_US.ts. Keep precedence
  // identical to HeroWidget so the two launchers stay in sync.
  const heroVars = { brand: brand.brandName, name: firstName }
  const greetingText = (brand.homeGreeting && interpolate(brand.homeGreeting, heroVars))
    || t(greetingKey())
  const headlineTemplate = brand.homeHeadline || t('base.home.hero.headline')
  const headlineRendered = interpolate(headlineTemplate, heroVars)
  const headlineParts = headlineRendered.split(brand.brandName)
  const placeholderText = (brand.homePlaceholder && interpolate(brand.homePlaceholder, heroVars))
    || t('base.home.hero.placeholder')

  return (
    <div className="min-h-full bg-background">
      {/* Ambient gradient — a subtle hero backdrop instead of plain white */}
      <div className="relative w-full">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[400px] bg-gradient-to-b from-primary/[0.04] via-background to-background" />
        <div className="pointer-events-none absolute top-0 start-1/4 w-[600px] h-[600px] rounded-full bg-primary/[0.06] blur-3xl" />

        <div className="relative w-full max-w-6xl mx-auto px-6 md:px-10 pt-16 pb-10">
          {/* ── Greeting + command bar ─────────────────────────── */}
          {!inDrillView && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="mb-10"
            >
              <p className="text-sm text-muted-foreground mb-1.5">{greetingText}{firstName && `, ${firstName}`}</p>
              <h1 className="text-2xl md:text-3xl font-semibold tracking-tight mb-6">
                {headlineParts.map((part, i) => (
                  <React.Fragment key={i}>
                    {part}
                    {i < headlineParts.length - 1 && (
                      <span className="text-primary">{brand.brandName}</span>
                    )}
                  </React.Fragment>
                ))}
              </h1>

              <div className="relative max-w-2xl">
                <Search className="absolute start-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  ref={searchRef}
                  placeholder={placeholderText}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="ps-11 pe-20 h-12 text-base rounded-2xl bg-card/80 backdrop-blur-xl shadow-sm border-border/60 focus-visible:ring-2 focus-visible:ring-primary/30"
                />
                <kbd className="absolute end-3 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/60 px-1.5 h-6 text-[10px] font-mono text-muted-foreground">
                  <Command className="h-3 w-3" /> K
                </kbd>
              </div>

              {/* Quick action chips */}
              {!search.trim() && quickActions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <span className="text-xs uppercase tracking-wider text-muted-foreground/70 me-1">Quick</span>
                  {quickActions.map((app, i) => {
                    return (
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
                        {appName(app)}
                      </motion.button>
                    )
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* Drill view header */}
          {inDrillView && drilled && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8 pt-6"
            >
              <button
                onClick={() => setActiveGroup(null)}
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3"
              >
                <ArrowLeft className="h-4 w-4" /> Back to workspace
              </button>
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-xl shadow-sm"
                  style={{ backgroundColor: drilled.color }}
                >
                  {React.createElement(getIconComponent(drilled.icon), { className: 'h-5 w-5 text-white' })}
                </div>
                <div>
                  <h2 className="text-xl font-semibold tracking-tight">{drilled.label}</h2>
                  <p className="text-xs text-muted-foreground">{drilled.apps.length} {drilled.apps.length === 1 ? 'app' : 'apps'}</p>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* ── Bento grid (workspace overview) ─────────────────────── */}
      <div className="relative w-full max-w-6xl mx-auto px-6 md:px-10 pb-16">
        {!inDrillView && !search.trim() && (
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
                onClick={() => setActiveGroup(g.key)}
                onAppClick={(code) => navigateToApp(code)}
                appName={appName}
              />
            ))}

            {groups.length === 0 && (
              <div className="col-span-full flex flex-col items-center gap-3 py-20 text-muted-foreground">
                <LayoutGrid className="h-10 w-10 opacity-30" />
                <p className="text-base font-medium">No apps installed yet</p>
              </div>
            )}
          </motion.div>
        )}

        {/* Drilled apps */}
        {drilled && (
          <DragDropContext onDragEnd={onDragEnd}>
            <Droppable droppableId="app-grid" direction="horizontal">
              {(provided) => (
                <motion.div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  initial="hidden"
                  animate="show"
                  variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4"
                >
                  {drilled.apps.map((app, index) => (
                    <AppTile
                      key={app.id}
                      app={app}
                      index={index}
                      onClick={() => navigateToApp(app.code)}
                      appName={appName(app)}
                    />
                  ))}
                  {provided.placeholder}
                </motion.div>
              )}
            </Droppable>
          </DragDropContext>
        )}

        {/* Search results */}
        {search.trim() && searchResults && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2">
            <p className="text-xs text-muted-foreground mb-4">
              {searchResults.length} {searchResults.length === 1 ? 'result' : 'results'} for "{search}"
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4">
              {searchResults.map((app, i) => (
                <AppTile key={app.id} app={app} index={i} onClick={() => navigateToApp(app.code)} appName={appName(app)} />
              ))}
            </div>
            {searchResults.length === 0 && (
              <div className="flex flex-col items-center gap-3 py-20 text-muted-foreground">
                <Search className="h-10 w-10 opacity-30" />
                <p className="text-base font-medium">No apps match "{search}"</p>
                <p className="text-xs">Try a different keyword or pick from your workspace below.</p>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  )
}

// ── Bento tile ───────────────────────────────────────────────────────

function BentoTile({
  group, index, onClick, onAppClick, appName,
}: {
  group: Group
  index: number
  onClick: () => void
  onAppClick: (code: string) => void
  appName: (a: AppItem) => string
}) {
  const Icon = getIconComponent(group.icon)
  // "Hero" treatment (richer copy, hover-expanded app preview) now keys
  // off the resolved span — admin override wins, else index 0 is hero
  // by the auto rule. Keeps the visuals consistent with the grid sizing.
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
      {/* Ambient gradient wash that picks up the category accent */}
      <div className={cn('absolute inset-0 bg-gradient-to-br opacity-60 transition-opacity duration-300 group-hover:opacity-100', group.hue)} />

      {/* Animated grain — subtle moving glow that follows hover */}
      <motion.div
        animate={hovered ? { opacity: 0.5, scale: 1.2 } : { opacity: 0.25, scale: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="absolute -top-12 -end-12 h-44 w-44 rounded-full blur-3xl pointer-events-none"
        style={{ backgroundColor: group.color }}
      />

      <div className="relative h-full flex flex-col justify-between p-5">
        {/* Top: icon + label */}
        <div className="flex items-start justify-between">
          <motion.div
            whileHover={{ scale: 1.05, rotate: -2 }}
            transition={{ type: 'spring', stiffness: 300, damping: 18 }}
            className={cn(
              'flex items-center justify-center rounded-xl shadow-sm',
              isHero ? 'h-12 w-12' : 'h-10 w-10',
            )}
            style={{ backgroundColor: group.color }}
          >
            <Icon className={cn(isHero ? 'h-6 w-6' : 'h-5 w-5', 'text-white')} />
          </motion.div>
          <motion.div
            animate={hovered ? { x: 0, opacity: 1 } : { x: -4, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="text-muted-foreground"
          >
            <ArrowRight className="h-4 w-4" />
          </motion.div>
        </div>

        {/* Middle: label + count */}
        <div className="space-y-0.5 mt-auto">
          <h3 className={cn('font-semibold tracking-tight', isHero ? 'text-lg' : 'text-sm')}>
            {group.label}
          </h3>
          <p className="text-[11px] text-muted-foreground">
            {group.apps.length} {group.apps.length === 1 ? 'app' : 'apps'}
          </p>
        </div>

        {/* Bottom: app icon row — reveals/expands on hover */}
        <div className="mt-3">
          <AnimatePresence initial={false}>
            {hovered && isHero ? (
              // Hero tile shows full app names on hover — a quick-jump menu
              <motion.div
                key="hero-list"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-2 gap-1.5"
              >
                {group.apps.slice(0, 6).map((a) => {
                  const AppIcon = getIconComponent(a.icon)
                  return (
                    <button
                      key={a.id}
                      onClick={(e) => { e.stopPropagation(); onAppClick(a.code) }}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-background/40 hover:bg-background/80 border border-border/40 text-xs text-start transition-colors"
                    >
                      <span
                        className="h-5 w-5 flex items-center justify-center rounded-md shrink-0"
                        style={{ backgroundColor: a.color || group.color }}
                      >
                        <AppIcon className="h-3 w-3 text-white" />
                      </span>
                      <span className="truncate">{appName(a)}</span>
                    </button>
                  )
                })}
              </motion.div>
            ) : (
              // Compact tile: small icon row, the previews swell slightly on hover
              <motion.div
                key="icon-row"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex -space-x-1.5"
              >
                {group.apps.slice(0, 4).map((a, i) => {
                  const AppIcon = getIconComponent(a.icon)
                  return (
                    <motion.div
                      key={a.id}
                      animate={hovered ? { y: -2 } : { y: 0 }}
                      transition={{ delay: i * 0.03, duration: 0.18 }}
                      className="h-6 w-6 rounded-md border-2 border-card flex items-center justify-center"
                      style={{ backgroundColor: a.color || group.color }}
                      title={appName(a)}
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

// ── App tile (drilled / search view) ─────────────────────────────────

function AppTile({
  app, index, onClick, appName,
}: {
  app: AppItem
  index: number
  onClick: () => void
  appName: string
}) {
  const Icon = getIconComponent(app.icon)
  return (
    <Draggable draggableId={app.id} index={index}>
      {(provided, snapshot) => (
        <motion.div
          ref={provided.innerRef}
          {...provided.draggableProps}
          variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          whileHover={{ y: -2 }}
          className={cn(
            'group relative flex flex-col items-center gap-3 p-5 rounded-2xl border border-border/60 bg-card cursor-pointer select-none',
            snapshot.isDragging ? 'shadow-lg ring-2 ring-primary/20 z-toast' : 'shadow-xs hover:shadow-md',
            'transition-shadow duration-300',
          )}
          onClick={() => !snapshot.isDragging && onClick()}
          role="button"
          tabIndex={0}
          aria-label={appName}
          onKeyDown={(e) => e.key === 'Enter' && onClick()}
        >
          <div
            {...provided.dragHandleProps}
            className="absolute top-2 end-2 p-0.5 rounded opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity"
            onClick={(e) => e.stopPropagation()}
            aria-label="Reorder"
          >
            <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <motion.div
            whileHover={{ scale: 1.08, rotate: -3 }}
            transition={{ type: 'spring', stiffness: 350, damping: 18 }}
            className="flex h-12 w-12 items-center justify-center rounded-xl shadow-sm"
            style={{ backgroundColor: app.color || 'hsl(var(--primary))' }}
          >
            <Icon className="h-6 w-6 text-white" />
          </motion.div>
          <span className="text-xs font-medium text-center leading-tight line-clamp-2">
            {appName}
          </span>
          {app.category && (
            <span className="text-[9px] uppercase tracking-wider text-muted-foreground/60">
              {app.category}
            </span>
          )}
        </motion.div>
      )}
    </Draggable>
  )
}
