/**
 * CategoryAppRail — VS Code / Linear "activity bar" inside the sidebar.
 *
 * Positioned absolutely at the left edge of the existing shadcn Sidebar
 * (its `[data-sidebar="sidebar"]` inner container) and pushes the rest
 * of the sidebar content right by the rail width via a scoped CSS rule.
 * No outer wrapper, no fighting fixed positioning — the rail lives
 * inside the sidebar's own extent.
 *
 * Two grouping modes:
 *   • Submodule active (operations.products): siblings are the parent
 *     app + all of its submodules sharing the same prefix.
 *   • Top-level app active: siblings are all top-level apps in the
 *     same `category`.
 *
 * Motion: framer-motion drives the active-indicator (a vertical bar
 * that slides between active items with shared `layoutId`), the icon
 * tile scale-on-hover, and a tiny entry stagger when the rail mounts.
 */
import React, { useEffect, useMemo, useState } from 'react'
import { useNavigationStore, type AppItem } from '@/stores/navigation'
import * as LucideIcons from 'lucide-react'
// Tooltips no longer needed — labels live inline under each icon now.
import { Home, Sliders } from 'lucide-react'
import { useToken } from '@/core/AppContext'
import { motion } from 'framer-motion'
import { RailCustomizeDialog, useRailPrefs } from './RailCustomizeDialog'

function getIconComponent(iconName?: string): React.ElementType {
  if (!iconName) return LucideIcons.Box
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || LucideIcons.Box
}

function parentCode(code: string): string | null {
  const dot = code.indexOf('.')
  return dot > 0 ? code.slice(0, dot) : null
}

/**
 * Whether the rail should render for the current active app. Exported
 * so AppShell can pad the sidebar / pick a wider --sidebar-width using
 * the same predicate the rail itself uses internally. Reads from the
 * navigation store the rail also reads from, so they can't drift.
 */
export function useShouldShowRail(): boolean {
  const apps = useNavigationStore((s) => s.apps)
  const activeAppCode = useNavigationStore((s) => s.activeAppCode)
  return useMemo(() => {
    const active = apps.find((a) => a.code === activeAppCode)
    if (!active) return false
    const ap = parentCode(active.code)
    const sibs = ap
      ? apps.filter((a) => a.status === 'active' && (a.code === ap || a.code.startsWith(`${ap}.`)))
      : apps.filter((a) => a.status === 'active' && a.category === active.category && !a.code.includes('.'))
    return sibs.length >= 2
  }, [apps, activeAppCode])
}

export const CategoryAppRail: React.FC = () => {
  const apps = useNavigationStore((s) => s.apps)
  const setApps = useNavigationStore((s) => s.setApps)
  const activeAppCode = useNavigationStore((s) => s.activeAppCode)
  const navigateToApp = useNavigationStore((s) => s.navigateToApp)
  const navigateToHome = useNavigationStore((s) => s.navigateToHome)
  const token = useToken()

  // Self-fetch when the store is empty — covers users who landed via
  // a deep URL and never went through the launcher.
  useEffect(() => {
    if (apps.length > 0 || !token) return
    // Same domain as AppLauncher / useAppFetch — `application=true` is
    // the single source of truth for "shows in the launcher rail."
    const domain = JSON.stringify([
      ['status', '=', 'installed'],
      ['isActive', '=', true],
      ['application', '=', true],
      ['hidden', '=', false],
    ])
    fetch(`/api/v1/modules?limit=100&domain=${encodeURIComponent(domain)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => {
        if (!r?.data) return
        const appData: AppItem[] = (r.data || []).map((a: any) => ({
          id: a.id, name: a.name, code: a.code, description: a.description,
          icon: a.icon, color: a.color, category: a.category, module: a.code,
          sequence: a.sequence || 10, status: 'active',
        }))
        appData.sort((a, b) => a.sequence - b.sequence)
        setApps(appData)
      })
      .catch(() => {})
  }, [apps.length, token, setApps])

  // Rail prefs — display mode + per-user hidden apps. Persisted to
  // localStorage by RailCustomizeDialog; the rail subscribes via the
  // shared hook so both update without prop drilling.
  const { mode: railMode, hidden: hiddenCodes } = useRailPrefs()
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const showLabels = railMode === 'labels'

  const { siblings, activeApp, allCandidates } = useMemo(() => {
    const active = apps.find((a) => a.code === activeAppCode) || null
    if (!active) return { siblings: [] as AppItem[], activeApp: active, allCandidates: [] as AppItem[] }
    const activeParent = parentCode(active.code)
    let pool: AppItem[]
    if (activeParent) {
      pool = apps.filter(
        (a) => a.status === 'active' && (a.code === activeParent || a.code.startsWith(`${activeParent}.`)),
      )
    } else {
      pool = apps.filter(
        (a) => a.status === 'active' && a.category === active.category && !a.code.includes('.'),
      )
    }
    // siblings = visible set (after user-toggled hides). Keep the full
    // pool too so the customise dialog can show everything regardless.
    const visible = pool.filter((a) => !hiddenCodes.has(a.code))
    return { siblings: visible, activeApp: active, allCandidates: pool }
  }, [apps, activeAppCode, hiddenCodes])

  // Hide when there's genuinely nothing meaningful to switch between
  // (single-app category) — but NOT when the user has manually hidden
  // everything via the customise dialog, otherwise they lose the only
  // entry point to un-hide. Check `allCandidates` (the unfiltered pool)
  // for the "no real choices" case; if there ARE candidates, always
  // render so the Customise button stays reachable.
  if (!activeApp || allCandidates.length < 2) return null

  // Rail width switches based on mode — icons-only is 56 px, icons +
  // labels is 76 px. Driven by the user's persisted pref so the rail
  // and any layout depending on its width stay in sync.
  const railWidth = showLabels ? 'w-[76px]' : 'w-14'

  return (
    <>
      <motion.aside
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className={`flex flex-col items-stretch gap-0.5 ${railWidth} shrink-0 h-full bg-sidebar/95 border-e border-sidebar-border/50 py-2 px-1 overflow-y-auto`}
        aria-label={`${activeApp.category || activeApp.name} apps`}
      >
        {/* Home — escape hatch back to the launcher */}
        <RailItem
          Icon={Home}
          label="Home"
          active={false}
          color="hsl(var(--sidebar-foreground))"
          showLabel={showLabels}
          onClick={() => navigateToHome()}
          ariaLabel="Back to all apps"
        />

        <div className="my-1 mx-3 h-px bg-sidebar-border/60" />

        {/* Sibling apps with staggered entry */}
        {siblings.map((app, idx) => {
          const Icon = getIconComponent(app.icon)
          const isActive = app.code === activeAppCode
          return (
            <motion.div
              key={app.id}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.04 + idx * 0.025, duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <RailItem
                Icon={Icon}
                label={app.name}
                active={isActive}
                color={app.color || 'hsl(var(--primary))'}
                showLabel={showLabels}
                onClick={() => navigateToApp(app.code)}
                ariaLabel={app.name}
              />
            </motion.div>
          )
        })}

        {/* Customise — opens the RailCustomizeDialog (hide apps,
            switch icons-only vs icons+labels). Sticks to the bottom of
            the rail with mt-auto so it's always reachable. */}
        <div className="mt-auto pt-1">
          <RailItem
            Icon={Sliders}
            label="Customise"
            active={false}
            color="hsl(var(--sidebar-foreground))"
            showLabel={showLabels}
            onClick={() => setCustomizeOpen(true)}
            ariaLabel="Customise navigation"
          />
        </div>
      </motion.aside>

      <RailCustomizeDialog
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        candidates={allCandidates}
      />
    </>
  )
}

// ── RailItem ────────────────────────────────────────────────────────
//
// ClickUp-style cell: rounded square hosting an icon, with a label
// underneath. Active state lifts the icon tile to `bg-sidebar-accent`,
// brightens the label, and pins a vertical accent bar to the rail's
// leading edge (the "tab" cursor). All semantic colours route through
// sidebar tokens so the rail respects the active ThemeKit theme.

interface RailItemProps {
  Icon: React.ElementType
  label: string
  active: boolean
  color: string
  /** When false, the cell hides the text label below the icon and
   *  reverts to icon-only mode (still keeps the title attr for hover). */
  showLabel?: boolean
  onClick: () => void
  ariaLabel?: string
}

const RailItem: React.FC<RailItemProps> = ({ Icon, label, active, color, showLabel = true, onClick, ariaLabel }) => {
  return (
    <motion.button
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
      onClick={onClick}
      aria-label={ariaLabel || label}
      aria-current={active ? 'page' : undefined}
      title={!showLabel ? label : undefined}
      className="group relative flex flex-col items-center gap-1 px-1 py-1.5 rounded-lg transition-colors w-full text-center"
    >
      {/* Accent bar on the rail's leading edge — pinned to the cell,
          spans its full height so it reads as a tab rather than a chip. */}
      {active && (
        <span
          aria-hidden="true"
          className="absolute -start-1 inset-y-2 w-[3px] rounded-e-full rtl:rounded-e-none rtl:rounded-s-full"
          style={{ backgroundColor: color }}
        />
      )}
      {/* Icon tile */}
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors
          ${active
            ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-xs'
            : 'text-sidebar-foreground/65 group-hover:bg-sidebar-accent/60 group-hover:text-sidebar-foreground'}
        `}
      >
        <Icon className="h-4 w-4" />
      </span>
      {/* Label — only rendered in 'icons+labels' mode. line-clamp-2
          lets two-word names like "Capital Assets" / "Bank Feeds" /
          "Magic Inbox" wrap onto a second line instead of being
          ellipsed to uselessness ("Capital A…", "Bank Fee…"). Words
          wrap on whitespace; single long words still ellipse on the
          second line. `min-w-0` keeps the truncation rules honored
          inside the flex column. */}
      {showLabel && (
        <span
          className={`text-[10px] font-medium leading-tight max-w-full min-w-0 line-clamp-2 break-words transition-colors
            ${active ? 'text-sidebar-foreground' : 'text-sidebar-foreground/60 group-hover:text-sidebar-foreground/90'}
          `}
          title={label}
        >
          {label}
        </span>
      )}
    </motion.button>
  )
}
