import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { useNavigationStore, type AppItem, type MenuItem } from '@/stores/navigation'
import { useMenuTree } from '@/hooks/useMenus'
import { useTranslation } from '@/lib/i18n'
import { modelToEndpoint } from '@/lib/utils'
import {
  Clock,
  LayoutGrid,
  FileText,
  Search,
  X,
  Zap,
  Hash,
  ArrowRight,
  Star,
} from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

// ── Constants ──────────────────────────────────────────────────────────

const RECENT_SEARCHES_KEY = 'buildlish_recent_searches'
const RECENT_ITEMS_KEY = 'buildlish_recent_items'
const MAX_RECENT_SEARCHES = 5
const MAX_RECENT_ITEMS = 8
const SEARCH_DEBOUNCE_MS = 200
const MIN_SEARCH_LENGTH = 2

// ── Types ──────────────────────────────────────────────────────────────

interface CommandPaletteProps {
  token: string
}

interface RecentSearch {
  term: string
  timestamp: number
}

interface RecentItem {
  id: string
  name: string
  model: string
  modelLabel: string
  appCode: string
  menuCode: string
  timestamp: number
}

interface RecordResult {
  id: string
  name: string
  model: string
  modelLabel: string
  appCode?: string
  menuCode?: string
}

interface NavigationItem {
  menuCode: string
  appCode: string
  appName: string
  menuName: string
  icon?: string
  model?: string
  type?: string
}

interface QuickAction {
  id: string
  name: string
  shortcut?: string
  icon: React.ElementType
  action: () => void
  category: 'navigation' | 'action' | 'settings'
}

// ── Fuzzy Match ────────────────────────────────────────────────────────

function fuzzyMatch(query: string, target: string): { match: boolean; score: number } {
  const q = query.toLowerCase()
  const t = target.toLowerCase()

  // Exact substring match — highest score
  if (t.includes(q)) {
    const startBonus = t.startsWith(q) ? 100 : 0
    return { match: true, score: 200 + startBonus - t.indexOf(q) }
  }

  // Fuzzy character-by-character match
  let qi = 0
  let score = 0
  let prevMatch = false
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi++
      score += prevMatch ? 3 : 1 // consecutive matches score higher
      if (ti === 0 || t[ti - 1] === ' ' || t[ti - 1] === '_' || t[ti - 1] === '-') {
        score += 5 // word boundary bonus
      }
      prevMatch = true
    } else {
      prevMatch = false
    }
  }

  if (qi === q.length) {
    return { match: true, score }
  }

  return { match: false, score: 0 }
}

// ── Helpers ────────────────────────────────────────────────────────────

function getIconComponent(iconName?: string): React.ElementType {
  if (!iconName) return LayoutGrid
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || LayoutGrid
}

function loadRecentSearches(): RecentSearch[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY)
    if (!raw) return []
    return (JSON.parse(raw) as RecentSearch[])
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, MAX_RECENT_SEARCHES)
  } catch {
    return []
  }
}

function saveRecentSearch(term: string): void {
  const trimmed = term.trim()
  if (!trimmed) return
  try {
    const existing = loadRecentSearches().filter((s) => s.term !== trimmed)
    const updated: RecentSearch[] = [
      { term: trimmed, timestamp: Date.now() },
      ...existing,
    ].slice(0, MAX_RECENT_SEARCHES)
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated))
  } catch {}
}

function loadRecentItems(): RecentItem[] {
  try {
    const raw = localStorage.getItem(RECENT_ITEMS_KEY)
    if (!raw) return []
    return (JSON.parse(raw) as RecentItem[])
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, MAX_RECENT_ITEMS)
  } catch {
    return []
  }
}

function saveRecentItem(item: Omit<RecentItem, 'timestamp'>): void {
  try {
    const existing = loadRecentItems().filter((r) => r.id !== item.id || r.model !== item.model)
    const updated: RecentItem[] = [
      { ...item, timestamp: Date.now() },
      ...existing,
    ].slice(0, MAX_RECENT_ITEMS)
    localStorage.setItem(RECENT_ITEMS_KEY, JSON.stringify(updated))
  } catch {}
}

function clearRecentSearches(): void {
  try { localStorage.removeItem(RECENT_SEARCHES_KEY) } catch {}
}

function buildNavigationItems(apps: AppItem[], menuItems: MenuItem[]): NavigationItem[] {
  const items: NavigationItem[] = []
  const appById = new Map(apps.map((a) => [a.id, a]))

  function walk(menus: MenuItem[]) {
    for (const menu of menus) {
      if (menu.model || menu.action_type === 'view') {
        const app = menu.appId ? appById.get(menu.appId) : undefined
        if (app) {
          items.push({
            menuCode: menu.code,
            appCode: app.code,
            appName: app.name,
            menuName: menu.name,
            icon: menu.icon || app.icon,
            model: menu.model,
            type: menu.view_type,
          })
        }
      }
      if (menu.children?.length) walk(menu.children)
    }
  }

  walk(menuItems)
  return items
}

// ── Component ──────────────────────────────────────────────────────────

export const CommandPalette: React.FC<CommandPaletteProps> = ({ token }) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([])
  const [recentItems, setRecentItems] = useState<RecentItem[]>([])
  const [records, setRecords] = useState<RecordResult[]>([])
  const [loadingRecords, setLoadingRecords] = useState(false)
  const [activeSection, setActiveSection] = useState<'all' | 'pages' | 'records'>('all')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const apps = useNavigationStore((s) => s.apps)
  const storeMenuItems = useNavigationStore((s) => s.menuItems)
  const setMenuItems = useNavigationStore((s) => s.setMenuItems)
  const setApps = useNavigationStore((s) => s.setApps)
  // Pull from the shared module-level menus cache rather than firing a
  // dedicated /api/v1/menus call from the palette — same source as the
  // sidebar and top-bar navigation.
  const { tree: cachedMenuTree } = useMenuTree()
  const menuItems: MenuItem[] = storeMenuItems.length > 0
    ? storeMenuItems
    : (cachedMenuTree as unknown as MenuItem[])
  const navigateToApp = useNavigationStore((s) => s.navigateToApp)
  const navigateToMenu = useNavigationStore((s) => s.navigateToMenu)
  const navigateToForm = useNavigationStore((s) => s.navigateToForm)
  const navigateToAppMenu = useNavigationStore((s) => s.navigateToAppMenu)
  const navigateToHome = useNavigationStore((s) => s.navigateToHome)

  // Ensure menus & apps are loaded so search works even from the home/apps page.
  // Menus come from the shared cache (no per-palette fetch); we just
  // mirror them into the navigation store on first mount so other
  // surfaces that read `store.menuItems` directly (breadcrumbs, etc.)
  // see the same data.
  useEffect(() => {
    if (storeMenuItems.length === 0 && cachedMenuTree.length > 0) {
      setMenuItems(cachedMenuTree as unknown as MenuItem[])
    }
    if (apps.length === 0) {
      const domain = encodeURIComponent(JSON.stringify([['status','=','installed'],['isActive','=',true],['application','=',true],['hidden','=',false]]))
      fetch(`/api/v1/modules?limit=100&domain=${domain}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((result) => {
          if (result.data) setApps(result.data.map((a: any) => ({ ...a, module: a.code, status: 'active' })))
        })
        .catch(() => {})
    }
  }, [token])

  const navigationItems = React.useMemo(
    () => buildNavigationItems(apps, menuItems),
    [apps, menuItems]
  )

  // ── Quick Actions ──────────────────────────────────────────────────

  const quickActions: QuickAction[] = React.useMemo(() => [
    {
      id: 'go-home',
      name: t('base.nav.home') || 'Home',
      shortcut: 'Alt+H',
      icon: LayoutGrid,
      action: () => { navigateToHome(); setOpen(false) },
      category: 'navigation',
    },
    {
      id: 'new-record',
      name: t('base.action.create') || 'New Record',
      shortcut: 'Ctrl+N',
      icon: FileText,
      action: () => { navigateToForm(); setOpen(false) },
      category: 'action',
    },
  ], [t, navigateToHome, navigateToForm])

  // ── Keyboard shortcut: Cmd+K / Ctrl+K ────────────────────────────

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (open) {
      setRecentSearches(loadRecentSearches())
      setRecentItems(loadRecentItems())
      setQuery('')
      setRecords([])
      setActiveSection('all')
    }
  }, [open])

  // ── Cross-model record search ──────────────────────────────────────

  const searchRecords = useCallback(
    async (searchTerm: string) => {
      if (abortRef.current) abortRef.current.abort()

      if (searchTerm.length < MIN_SEARCH_LENGTH) {
        setRecords([])
        setLoadingRecords(false)
        return
      }

      // Build models to search across (all nav items with models)
      const modelsToSearch = [...new Set(
        navigationItems
          .filter(n => n.model)
          .map(n => ({
            model: n.model!,
            label: n.menuName,
            appCode: n.appCode,
            menuCode: n.menuCode,
          }))
      )]

      if (modelsToSearch.length === 0) {
        setRecords([])
        setLoadingRecords(false)
        return
      }

      const controller = new AbortController()
      abortRef.current = controller
      setLoadingRecords(true)

      try {
        // Search up to 5 models in parallel, 3 results each
        const searchPromises = modelsToSearch.slice(0, 5).map(async (m) => {
          try {
            const endpoint = modelToEndpoint(m.model)
            const res = await fetch(
              `/api/data/${endpoint}?search=${encodeURIComponent(searchTerm)}&limit=3`,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
                signal: controller.signal,
              }
            )
            if (!res.ok) return []
            const result = await res.json()
            return (result.data || []).map((r: any) => ({
              id: r.id,
              name: r.name || r.displayName || r.title || r.code || r.firstName || `#${r.id?.slice(0, 8)}`,
              model: endpoint,
              modelLabel: m.label,
              appCode: m.appCode,
              menuCode: m.menuCode,
            }))
          } catch {
            return []
          }
        })

        const results = await Promise.all(searchPromises)
        const allRecords = results.flat().slice(0, 10)
        setRecords(allRecords)
      } catch (err: any) {
        if (err.name !== 'AbortError') setRecords([])
      } finally {
        setLoadingRecords(false)
      }
    },
    [token, navigationItems]
  )

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => searchRecords(query), SEARCH_DEBOUNCE_MS)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [query, searchRecords])

  useEffect(() => {
    return () => { if (abortRef.current) abortRef.current.abort() }
  }, [])

  // ── Handlers ─────────────────────────────────────────────────────

  const handleSelectNavItem = (item: NavigationItem) => {
    navigateToApp(item.appCode)
    setTimeout(() => navigateToMenu(item.menuCode), 0)
    setOpen(false)
  }

  const handleSelectRecord = (record: RecordResult) => {
    saveRecentSearch(query)
    saveRecentItem({
      id: record.id,
      name: record.name,
      model: record.model,
      modelLabel: record.modelLabel,
      appCode: record.appCode || '',
      menuCode: record.menuCode || '',
    })

    // Navigate to the record's app/menu first, then open the form
    if (record.appCode && record.menuCode) {
      navigateToAppMenu(record.appCode, record.menuCode)
      setTimeout(() => navigateToForm(record.id), 0)
    } else {
      navigateToForm(record.id)
    }
    setOpen(false)
  }

  const handleSelectRecentItem = (item: RecentItem) => {
    if (item.appCode && item.menuCode) {
      navigateToAppMenu(item.appCode, item.menuCode)
      setTimeout(() => navigateToForm(item.id), 0)
    } else {
      navigateToForm(item.id)
    }
    setOpen(false)
  }

  const handleClearRecent = () => {
    clearRecentSearches()
    setRecentSearches([])
  }

  // ── Filtered navigation items with fuzzy matching ──────────────────

  const filteredNavItems = React.useMemo(() => {
    if (!query) return navigationItems.slice(0, 6)
    return navigationItems
      .map((item) => {
        const nameMatch = fuzzyMatch(query, item.menuName)
        const appMatch = fuzzyMatch(query, item.appName)
        const modelMatch = item.model ? fuzzyMatch(query, item.model) : { match: false, score: 0 }
        const bestScore = Math.max(nameMatch.score, appMatch.score, modelMatch.score)
        return { item, match: nameMatch.match || appMatch.match || modelMatch.match, score: bestScore }
      })
      .filter((r) => r.match)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((r) => r.item)
  }, [query, navigationItems])

  // Filtered quick actions
  const filteredActions = React.useMemo(() => {
    if (!query) return quickActions
    return quickActions.filter(a => fuzzyMatch(query, a.name).match)
  }, [query, quickActions])

  // Group navigation items by app
  const navGrouped = React.useMemo(() => {
    const groups = new Map<string, NavigationItem[]>()
    for (const item of filteredNavItems) {
      const existing = groups.get(item.appCode) || []
      existing.push(item)
      groups.set(item.appCode, existing)
    }
    return groups
  }, [filteredNavItems])

  // ── Render ───────────────────────────────────────────────────────

  const hasRecentSearches = recentSearches.length > 0 && !query
  const hasRecentItems = recentItems.length > 0 && !query
  const hasNavResults = filteredNavItems.length > 0
  const hasRecordResults = records.length > 0
  const showAll = activeSection === 'all'

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder={t('base.command.placeholder') || 'Type to search pages, records, actions...'}
        value={query}
        onValueChange={setQuery}
      />

      {/* Section tabs */}
      {query.length >= MIN_SEARCH_LENGTH && (
        <div className="flex items-center gap-1 px-3 py-1.5 border-b">
          {(['all', 'pages', 'records'] as const).map((section) => (
            <button
              key={section}
              onClick={() => setActiveSection(section)}
              className={cn(
                'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                activeSection === section
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted'
              )}
            >
              {section === 'all' ? t('base.command.all') || 'All'
                : section === 'pages' ? t('base.command.pages') || 'Pages'
                : t('base.command.records') || 'Records'}
            </button>
          ))}
        </div>
      )}

      <CommandList className="max-h-[400px]">
        <CommandEmpty>
          {loadingRecords
            ? (
              <div className="flex items-center gap-2 justify-center py-6 text-muted-foreground">
                <Search className="h-4 w-4 animate-pulse" />
                {t('base.msg.searching') || 'Searching...'}
              </div>
            )
            : (
              <div className="flex flex-col items-center gap-2 py-6">
                <Search className="h-8 w-8 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">
                  {t('base.view.no_results') || 'No results found'}
                </p>
                <p className="text-xs text-muted-foreground/60">
                  {t('base.command.try_different') || 'Try a different search term'}
                </p>
              </div>
            )}
        </CommandEmpty>

        {/* Recent items (visited records) */}
        {hasRecentItems && !query && (
          <CommandGroup heading={
            <span className="flex items-center gap-1.5">
              <Star className="h-3 w-3" />
              {t('base.command.recent_items') || 'Recently Viewed'}
            </span>
          }>
            {recentItems.map((item) => (
              <CommandItem
                key={`recent-item-${item.model}-${item.id}`}
                value={`recent-item:${item.name} ${item.modelLabel}`}
                onSelect={() => handleSelectRecentItem(item)}
              >
                <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="truncate">{item.name}</span>
                  <span className="text-xs text-muted-foreground truncate">{item.modelLabel}</span>
                </div>
                <ArrowRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Recent searches */}
        {hasRecentSearches && (
          <>
            {hasRecentItems && <CommandSeparator />}
            <CommandGroup heading={
              <span className="flex items-center gap-1.5">
                <Clock className="h-3 w-3" />
                {t('base.command.recent') || 'Recent Searches'}
              </span>
            }>
              {recentSearches.map((search) => (
                <CommandItem
                  key={`recent-${search.term}`}
                  value={`recent:${search.term}`}
                  onSelect={() => setQuery(search.term)}
                >
                  <Search className="h-4 w-4 text-muted-foreground" />
                  <span>{search.term}</span>
                </CommandItem>
              ))}
              <CommandItem
                value="clear-recent"
                onSelect={handleClearRecent}
                className="text-muted-foreground"
              >
                <X className="h-4 w-4" />
                <span>{t('base.action.clear') || 'Clear recent'}</span>
              </CommandItem>
            </CommandGroup>
          </>
        )}

        {/* Quick actions */}
        {filteredActions.length > 0 && !query && (
          <>
            <CommandSeparator />
            <CommandGroup heading={
              <span className="flex items-center gap-1.5">
                <Zap className="h-3 w-3" />
                {t('base.command.quick_actions') || 'Quick Actions'}
              </span>
            }>
              {filteredActions.map((action) => (
                <CommandItem
                  key={action.id}
                  value={`action:${action.name}`}
                  onSelect={action.action}
                >
                  <action.icon className="h-4 w-4 text-muted-foreground" />
                  <span className="flex-1">{action.name}</span>
                  {action.shortcut && (
                    <kbd className="pointer-events-none hidden h-5 select-none items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground sm:flex">
                      {action.shortcut}
                    </kbd>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {/* Navigation items grouped by app */}
        {hasNavResults && (showAll || activeSection === 'pages') && (
          <>
            {(hasRecentSearches || hasRecentItems || !query) && query && <CommandSeparator />}
            {Array.from(navGrouped.entries()).map(([appCode, items]) => {
              const appName = items[0]?.appName || appCode
              return (
                <CommandGroup
                  key={`nav-${appCode}`}
                  heading={
                    <span className="flex items-center gap-1.5">
                      <LayoutGrid className="h-3 w-3" />
                      {appName}
                    </span>
                  }
                >
                  {items.map((item) => {
                    const Icon = getIconComponent(item.icon)
                    return (
                      <CommandItem
                        key={`nav-${item.menuCode}`}
                        value={`nav:${item.appName} ${item.menuName} ${item.model || ''}`}
                        onSelect={() => handleSelectNavItem(item)}
                      >
                        <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="truncate">{item.menuName}</span>
                        </div>
                        {item.type && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 shrink-0">
                            {item.type}
                          </Badge>
                        )}
                        <ArrowRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              )
            })}
          </>
        )}

        {/* Record results from cross-model search */}
        {hasRecordResults && (showAll || activeSection === 'records') && (
          <>
            {hasNavResults && <CommandSeparator />}
            <CommandGroup heading={
              <span className="flex items-center gap-1.5">
                <Hash className="h-3 w-3" />
                {t('base.command.records') || 'Records'}
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {records.length}
                </Badge>
              </span>
            }>
              {records.map((record) => (
                <CommandItem
                  key={`record-${record.model}-${record.id}`}
                  value={`record:${record.name} ${record.modelLabel} ${record.id}`}
                  onSelect={() => handleSelectRecord(record)}
                >
                  <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="truncate">{record.name}</span>
                    <span className="text-xs text-muted-foreground truncate">
                      {record.modelLabel}
                    </span>
                  </div>
                  <ArrowRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {/* Loading indicator */}
        {loadingRecords && !hasRecordResults && query.length >= MIN_SEARCH_LENGTH && (
          <CommandGroup heading={t('base.command.records') || 'Records'}>
            {[1, 2, 3].map(i => (
              <CommandItem key={`loading-${i}`} disabled value={`loading-${i}`}>
                <div className="h-4 w-4 rounded bg-muted animate-pulse shrink-0" />
                <div className="flex flex-col gap-1 flex-1">
                  <div className="h-3.5 w-24 rounded bg-muted animate-pulse" />
                  <div className="h-3 w-16 rounded bg-muted animate-pulse" />
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>

      {/* Footer with keyboard hints */}
      <div className="flex items-center justify-between border-t px-3 py-2 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <kbd className="rounded border bg-muted px-1 py-0.5 font-mono">↑↓</kbd>
            {t('base.command.navigate') || 'Navigate'}
          </span>
          <span className="flex items-center gap-1">
            <kbd className="rounded border bg-muted px-1 py-0.5 font-mono">↵</kbd>
            {t('base.command.open') || 'Open'}
          </span>
          <span className="flex items-center gap-1">
            <kbd className="rounded border bg-muted px-1 py-0.5 font-mono">Esc</kbd>
            {t('base.command.close') || 'Close'}
          </span>
        </div>
        <span className="opacity-60">Buildlish</span>
      </div>
    </CommandDialog>
  )
}
