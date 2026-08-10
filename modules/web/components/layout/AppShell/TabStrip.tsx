/**
 * TabStrip — workspace tab bar.
 *
 * Sits between the AppShellHeader and AppShellContent. Each tab is a
 * saved snapshot of the navigation state (app + menu + view + record),
 * with the active tab acting as the source of truth for what
 * AppShellContent renders.
 *
 * What's wired:
 *   • Click a tab to switch (replays the snapshot into nav store)
 *   • × on hover, or middle-click, closes the tab
 *   • "+" button opens a fresh launcher tab
 *   • Drag a tab horizontally to reorder
 *   • Right-click opens a context menu (Close / Close others / Close
 *     to the right / Duplicate / Pop out / Close)
 *   • Pop out opens the tab's hash URL in a new browser window — gives
 *     real side-by-side multi-monitor without an in-canvas pane split
 *   • Tabs are visually grouped by app `category`: consecutive tabs
 *     sharing a category sit under one coloured rail with a small
 *     category label, so a 12-tab strip across CRM/Sales/Ops still
 *     reads at a glance
 *
 * The strip is hidden when there are no tabs — the bare launcher
 * doesn't get a 0-tab "phantom strip".
 */
import React from 'react'
import { Plus, X, Home, Copy, ExternalLink, XCircle, ChevronsRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTabsStore, type ViewTab } from '@/stores/tabs'
import { getIconComponent } from './icons'

export const TabStrip: React.FC = () => {
  const tabs = useTabsStore((s) => s.tabs)
  const activeTabId = useTabsStore((s) => s.activeTabId)
  const activateTab = useTabsStore((s) => s.activateTab)
  const closeTab = useTabsStore((s) => s.closeTab)
  const openNewTab = useTabsStore((s) => s.openNewTab)
  const reorderTabs = useTabsStore((s) => s.reorderTabs)
  const closeOthers = useTabsStore((s) => s.closeOthers)
  const closeToTheRight = useTabsStore((s) => s.closeToTheRight)
  const duplicateTab = useTabsStore((s) => s.duplicateTab)

  // ── Drag state ────────────────────────────────────────────────
  // dragIndex = which tab the user is currently dragging. dragOverIndex
  // = where it would land if dropped now (insertion point, NOT
  // overlap). We keep them in state (not a ref) because the drop
  // indicator needs to re-render on each dragover.
  const [dragIndex, setDragIndex] = React.useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = React.useState<number | null>(null)

  // ── Context menu state ───────────────────────────────────────
  // One menu per strip — anchored to the right-clicked tab via
  // (x, y) page coords. Lives here (not per-chip) so only one menu
  // can be open at a time.
  const [menu, setMenu] = React.useState<{ tabId: string; x: number; y: number } | null>(null)

  const onDrop = (toIndex: number) => {
    if (dragIndex === null) return
    // The dragged tab still occupies its original index in the
    // array, so `toIndex` is the visual insertion target. After we
    // remove the source, indices >= source shift left by one, so a
    // drop "after" the source needs a -1 correction. The store's
    // reorderTabs expects the post-removal index.
    const corrected = toIndex > dragIndex ? toIndex - 1 : toIndex
    reorderTabs(dragIndex, corrected)
    setDragIndex(null)
    setDragOverIndex(null)
  }

  if (tabs.length === 0) return null

  // Group consecutive tabs by category for the rail rendering. Tabs
  // without a category fall into a single "" bucket so they still
  // render as a contiguous run instead of vanishing.
  const groups: Array<{ category: string; color?: string; tabs: Array<{ tab: ViewTab; index: number }> }> = []
  tabs.forEach((tab, index) => {
    const key = tab.category || ''
    const last = groups[groups.length - 1]
    if (last && last.category === key) {
      last.tabs.push({ tab, index })
    } else {
      groups.push({ category: key, color: tab.appColor, tabs: [{ tab, index }] })
    }
  })

  return (
    <>
      <div
        // marginRight reserves space for the docked AssistantPanel —
        // same CSS var the header / content already honour, so the
        // strip shrinks in lockstep when the assistant opens.
        style={{ marginRight: 'var(--assistant-dock-width, 0px)' }}
        className="relative flex items-stretch h-9 shrink-0 bg-background border-b border-border/40 transition-[margin] duration-normal overflow-x-auto"
        // Allow drop at the very end of the strip (after the last
        // tab). When the user drags a tab past the last one,
        // dragOverIndex = tabs.length and we drop append-style.
        onDragOver={(e) => {
          if (dragIndex === null) return
          e.preventDefault()
          // Only the strip's own onDragOver (not a child's) reaches
          // here — child handlers stop propagation when they own the
          // hit. So this only fires in the empty trailing space.
        }}
      >
        {groups.map((group, gIdx) => (
          <div key={`grp-${gIdx}`} className="inline-flex items-stretch">
            {group.tabs.map(({ tab, index }) => (
              <React.Fragment key={tab.id}>
                {/* Drop-zone marker BEFORE this tab */}
                {dragIndex !== null && dragOverIndex === index && dragIndex !== index && (
                  <div className="w-0.5 bg-primary/70 my-1 rounded-full" aria-hidden />
                )}
                <TabChip
                  tab={tab}
                  active={tab.id === activeTabId}
                  groupColor={group.color}
                  groupLabel={group.category}
                  dragging={dragIndex === index}
                  onActivate={() => activateTab(tab.id)}
                  onClose={() => closeTab(tab.id)}
                  onDragStart={() => setDragIndex(index)}
                  onDragEnd={() => { setDragIndex(null); setDragOverIndex(null) }}
                  onDragOver={(insertBefore) => setDragOverIndex(insertBefore ? index : index + 1)}
                  onDrop={(insertBefore) => onDrop(insertBefore ? index : index + 1)}
                  onContextMenu={(x, y) => setMenu({ tabId: tab.id, x, y })}
                />
              </React.Fragment>
            ))}
          </div>
        ))}

        {/* Trailing drop indicator (after last tab) */}
        {dragIndex !== null && dragOverIndex === tabs.length && (
          <div className="w-0.5 bg-primary/70 my-1 rounded-full" aria-hidden />
        )}

        <button
          type="button"
          onClick={openNewTab}
          title="New tab"
          aria-label="New tab"
          className="inline-flex shrink-0 items-center justify-center w-9 h-full text-foreground/50 hover:text-foreground hover:bg-foreground/[0.04] transition-colors border-r border-border/30"
          // The "+" button is also a valid drop target — drop here to
          // append the dragged tab to the end of the strip.
          onDragOver={(e) => {
            if (dragIndex === null) return
            e.preventDefault()
            setDragOverIndex(tabs.length)
          }}
          onDrop={() => onDrop(tabs.length)}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {menu && (
        <TabContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          actions={{
            close: () => closeTab(menu.tabId),
            closeOthers: () => closeOthers(menu.tabId),
            closeToTheRight: () => closeToTheRight(menu.tabId),
            duplicate: () => duplicateTab(menu.tabId),
            popOut: () => popOutTab(tabs.find((t) => t.id === menu.tabId)),
          }}
          // Disable "Close others" / "Close to the right" when they'd
          // be no-ops so the menu items don't lie about availability.
          enabled={{
            closeOthers: tabs.length > 1,
            closeToTheRight: tabs.findIndex((t) => t.id === menu.tabId) < tabs.length - 1,
          }}
        />
      )}
    </>
  )
}

// ── Tab chip ──────────────────────────────────────────────────────

interface TabChipProps {
  tab: ViewTab
  active: boolean
  groupColor?: string
  /** Category name woven into the tooltip ("CRM · Sales") so a long
   *  strip stays understandable when labels truncate. The visual
   *  grouping itself is handled by the coloured top rail. */
  groupLabel: string
  dragging: boolean
  onActivate: () => void
  onClose: () => void
  onDragStart: () => void
  onDragEnd: () => void
  /** insertBefore = true means the drop target is "the gap to the
   *  left of this tab" (drop indicator on the leading edge). */
  onDragOver: (insertBefore: boolean) => void
  onDrop: (insertBefore: boolean) => void
  onContextMenu: (x: number, y: number) => void
}

function TabChip({
  tab,
  active,
  groupColor,
  groupLabel,
  dragging,
  onActivate,
  onClose,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onContextMenu,
}: TabChipProps) {
  // No app icon → Home (launcher / "New tab" state) so every tab
  // still has a leading mark and the strip stays rhythmic.
  const Icon = tab.appIcon ? getIconComponent(tab.appIcon) : Home
  return (
    <div
      role="tab"
      aria-selected={active}
      draggable
      onClick={onActivate}
      onMouseDown={(e) => {
        // Middle-click closes — browser convention. preventDefault
        // stops the OS auto-scroll cursor.
        if (e.button === 1) {
          e.preventDefault()
          onClose()
        }
      }}
      onDragStart={(e) => {
        // dataTransfer with a tiny payload keeps Firefox happy
        // (it ignores dragstart events with no dataTransfer set).
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', tab.id)
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        // Split the chip at the midpoint: leading half = "insert
        // before me", trailing half = "insert after me". Gives a
        // natural feel where the indicator follows the cursor.
        const rect = e.currentTarget.getBoundingClientRect()
        const insertBefore = e.clientX < rect.left + rect.width / 2
        onDragOver(insertBefore)
      }}
      onDrop={(e) => {
        e.preventDefault()
        e.stopPropagation()
        const rect = e.currentTarget.getBoundingClientRect()
        const insertBefore = e.clientX < rect.left + rect.width / 2
        onDrop(insertBefore)
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        onContextMenu(e.clientX, e.clientY)
      }}
      className={cn(
        'group relative inline-flex items-center gap-2 min-w-[140px] max-w-[220px] h-full ps-3 pe-1.5 cursor-pointer border-r border-border/30 select-none transition-all',
        active
          ? 'bg-background text-foreground'
          : 'bg-foreground/[0.025] text-foreground/65 hover:bg-foreground/[0.05] hover:text-foreground/85',
        dragging && 'opacity-50',
      )}
      style={
        active
          ? {
              // Active tab → solid coloured top bar in the app/group
              // colour. Doubles as the group rail's "active" anchor.
              boxShadow: `inset 0 2px 0 0 ${groupColor || 'hsl(var(--primary))'}`,
            }
          : groupColor
          ? {
              // Inactive tab in a coloured group → faint top bar in
              // the group colour. Reads as "all these tabs are
              // related" without dominating the strip when many
              // groups are open.
              boxShadow: `inset 0 2px 0 0 ${groupColor}33`,
            }
          : undefined
      }
      title={groupLabel ? `${tab.label} · ${groupLabel}` : tab.label}
    >
      <span
        className="flex h-4 w-4 items-center justify-center rounded-sm shrink-0"
        style={{ backgroundColor: tab.appColor || 'hsl(var(--muted-foreground) / 0.4)' }}
      >
        <Icon className="h-2.5 w-2.5 text-white" />
      </span>
      <span className="text-[12px] font-medium truncate flex-1">
        {tab.label}
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
        aria-label="Close tab"
        className={cn(
          'h-5 w-5 rounded flex items-center justify-center shrink-0 transition-opacity',
          active
            ? 'text-foreground/55 hover:text-foreground hover:bg-foreground/[0.08]'
            : 'text-foreground/40 hover:text-foreground hover:bg-foreground/[0.08] opacity-0 group-hover:opacity-100',
        )}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  )
}

// ── Context menu ──────────────────────────────────────────────────

interface TabContextMenuProps {
  x: number
  y: number
  onClose: () => void
  actions: {
    close: () => void
    closeOthers: () => void
    closeToTheRight: () => void
    duplicate: () => void
    popOut: () => void
  }
  enabled: {
    closeOthers: boolean
    closeToTheRight: boolean
  }
}

/**
 * Tiny custom context menu — pinned to (x, y) from a right-click.
 *
 * Rolled by hand instead of @radix-ui/react-context-menu because
 * (a) the dep isn't in the project, and (b) the surface is small
 * enough that a 30-line component is cheaper than another transitive
 * Radix install. Closes on outside-click or Escape.
 */
function TabContextMenu({ x, y, onClose, actions, enabled }: TabContextMenuProps) {
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  // Clamp position so the menu doesn't overflow the viewport on the
  // right edge / bottom edge. Approximate menu size (180x220) is
  // enough — we never need to be pixel-perfect, only "stays visible".
  const left = Math.min(x, window.innerWidth - 200)
  const top = Math.min(y, window.innerHeight - 240)

  return (
    <div
      ref={ref}
      style={{ left, top }}
      className="fixed z-50 min-w-[180px] rounded-md border border-border/60 bg-popover text-popover-foreground shadow-lg py-1 text-[13px]"
      role="menu"
    >
      <MenuRow icon={<X className="h-3.5 w-3.5" />} label="Close" onClick={() => { actions.close(); onClose() }} />
      <MenuRow icon={<XCircle className="h-3.5 w-3.5" />} label="Close others" onClick={() => { actions.closeOthers(); onClose() }} disabled={!enabled.closeOthers} />
      <MenuRow icon={<ChevronsRight className="h-3.5 w-3.5" />} label="Close to the right" onClick={() => { actions.closeToTheRight(); onClose() }} disabled={!enabled.closeToTheRight} />
      <div className="my-1 h-px bg-border/50" />
      <MenuRow icon={<Copy className="h-3.5 w-3.5" />} label="Duplicate" onClick={() => { actions.duplicate(); onClose() }} />
      <MenuRow icon={<ExternalLink className="h-3.5 w-3.5" />} label="Pop out window" onClick={() => { actions.popOut(); onClose() }} />
    </div>
  )
}

function MenuRow({
  icon, label, onClick, disabled,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-2 px-2.5 py-1.5 text-left transition-colors',
        disabled
          ? 'text-foreground/30 cursor-not-allowed'
          : 'hover:bg-accent hover:text-accent-foreground',
      )}
    >
      <span className="text-foreground/55">{icon}</span>
      {label}
    </button>
  )
}

// ── Pop-out ───────────────────────────────────────────────────────

/**
 * Reconstruct the URL hash that the navigation store's `updateHash`
 * would emit for this tab, then `window.open()` it in a new browser
 * window. Kept identical in shape (`#/app/menu` or `#/app/menu/recId`
 * or `#/app/menu/new`) so the popped-out window's `initFromHash` lands
 * on exactly the same view as the parent tab.
 *
 * This is our "side-by-side" story for Phase 2 — instead of refactoring
 * 121 useNavigationStore callsites for in-canvas pane splits, we hand
 * the multi-window problem to the OS window manager. Real cross-monitor
 * support, zero refactor.
 */
function popOutTab(tab: ViewTab | undefined): void {
  if (!tab || !tab.appCode) return
  let hash = `#/${tab.appCode}`
  if (tab.menuCode) {
    hash += `/${tab.menuCode}`
    if (tab.viewType === 'form') {
      hash += tab.recordId ? `/${tab.recordId}` : '/new'
    }
  }
  const url = `${window.location.pathname}${hash}`
  // Named target='_blank' + features hints to the browser to open a
  // real new window rather than a tab (some browsers honour this).
  window.open(url, '_blank', 'noopener,width=1280,height=860')
}
