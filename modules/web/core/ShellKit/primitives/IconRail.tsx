import React from 'react'
import * as LucideIcons from 'lucide-react'
import { RailRegistry, type RailItem } from '../registries/RailRegistry'
import { useWorkbenchStore } from '../hooks/useWorkbenchStore'
import { cn } from '@/lib/utils'

/**
 * IconRail — the left-edge vertical icon strip. Drives top-level
 * navigation in shells that follow the triple-column pattern.
 *
 * The rail renders three logical slots: top, middle (default), and
 * bottom. Items registered without a `slot` field land in the middle.
 * This lets a shell put the workspace switcher on top, the main nav
 * in the middle, and utility buttons (Invite, Upgrade) on the bottom
 * without any one-off composition code.
 *
 *   <IconRail width={48} />
 *
 * State: reads `activeRailId` from `useWorkbenchStore` and calls
 * `setRail` on click. Items can also pass their own `onActivate` which
 * fires after the store updates.
 */

export interface IconRailProps {
  /** Rail width in px. Defaults to 56 (matches ClickUp). */
  width?: number
  /** Optional override of the resolution context — most shells leave
   *  this undefined and the rail picks up the active persona from the
   *  shell automatically once integrated with AppContext (PR #2). */
  context?: Record<string, any>
  className?: string
  /** Optional top slot content — a logo, workspace switcher, etc. */
  brand?: React.ReactNode
}

function resolveIcon(icon: RailItem['icon']): React.ComponentType<{ className?: string; size?: number }> {
  if (typeof icon !== 'string') return icon
  const pascal = icon.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  return (LucideIcons as any)[pascal] || LucideIcons.Square
}

export const IconRail: React.FC<IconRailProps> = ({ width = 56, context, className, brand }) => {
  const activeId = useWorkbenchStore((s) => s.activeRailId)
  const setRail  = useWorkbenchStore((s) => s.setRail)

  const items = RailRegistry.resolve(context)
  const top    = items.filter((i) => i.slot === 'top')
  const middle = items.filter((i) => !i.slot || i.slot === 'middle')
  const bottom = items.filter((i) => i.slot === 'bottom')

  const handleClick = (item: RailItem) => {
    setRail(item.id)
    item.onActivate?.(context || {})
    if (item.href && typeof window !== 'undefined') {
      if (item.href.startsWith('#') || item.href.startsWith('/')) {
        window.location.hash = item.href.startsWith('#') ? item.href : `#${item.href}`
      } else {
        window.open(item.href, '_blank', 'noopener,noreferrer')
      }
    }
  }

  return (
    <aside
      className={cn(
        'flex flex-col items-center py-2 gap-1 border-r flex-shrink-0',
        'bg-[var(--shell-rail-bg)] border-[var(--shell-border)] text-[var(--shell-rail-fg)]',
        className,
      )}
      style={{ width }}
      aria-label="Primary navigation"
    >
      {brand && <div className="mb-2 flex items-center justify-center">{brand}</div>}

      <div className="flex flex-col items-center gap-1">
        {top.map((item) => (
          <RailButton key={item.id} item={item} active={item.id === activeId} onClick={() => handleClick(item)} />
        ))}
      </div>

      {top.length > 0 && middle.length > 0 && (
        <div className="my-1 w-6 border-t border-[var(--shell-border)]" aria-hidden />
      )}

      <div className="flex flex-col items-center gap-1 flex-1">
        {middle.map((item) => (
          <RailButton key={item.id} item={item} active={item.id === activeId} onClick={() => handleClick(item)} />
        ))}
      </div>

      {bottom.length > 0 && (
        <div className="flex flex-col items-center gap-1 mt-auto">
          {bottom.map((item) => (
            <RailButton key={item.id} item={item} active={item.id === activeId} onClick={() => handleClick(item)} />
          ))}
        </div>
      )}
    </aside>
  )
}

const RailButton: React.FC<{
  item: RailItem
  active: boolean
  onClick: () => void
}> = ({ item, active, onClick }) => {
  const Icon = resolveIcon(item.icon)
  return (
    <button
      type="button"
      onClick={onClick}
      title={item.label}
      aria-label={item.label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative w-10 h-10 rounded-lg flex flex-col items-center justify-center gap-0.5',
        'transition-colors duration-100',
        active
          ? 'bg-[var(--shell-rail-active-bg)] text-[var(--shell-rail-active-fg)]'
          : 'hover:bg-[var(--shell-rail-active-bg)] hover:text-[var(--shell-rail-active-fg)]',
      )}
    >
      <Icon size={18} className="shrink-0" />
      <span className="text-[9px] leading-none font-medium truncate max-w-[40px]">{item.label}</span>
      {item.badge !== undefined && (
        <span className="absolute top-1 right-1 inline-flex items-center justify-center min-w-[14px] h-[14px] px-1 rounded-full bg-[var(--shell-accent)] text-[var(--shell-accent-fg)] text-[9px] font-bold">
          {item.badge}
        </span>
      )}
    </button>
  )
}
