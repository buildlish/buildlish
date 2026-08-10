import React from 'react'
import { cn } from '@/lib/utils'
import { useShellPrefs } from '../hooks/useShellPrefs'

/**
 * TopBar — the horizontal strip at the top of the shell, spanning the
 * sidebar+workbench columns (or the full width — shells decide where to
 * mount it).
 *
 * Pure slot host: it doesn't know about workspaces, searches, or
 * avatars. Shells fill the three slots (`left`, `center`, `right`)
 * with whatever they want. The Shell Kit ships a couple of
 * pre-baked subcomponents (`WorkspaceSwitcher`, `GlobalSearch`,
 * `UserMenu`) that shells can drop in — see `topbar-blocks.tsx`
 * (PR #2).
 *
 *   <TopBar
 *     left={<WorkspaceSwitcher />}
 *     center={<GlobalSearch />}
 *     right={<><NotificationBell /><UserMenu /></>}
 *   />
 *
 * Height is 48px by default (matches Linear/ClickUp).
 */

export interface TopBarProps {
  left?: React.ReactNode
  center?: React.ReactNode
  right?: React.ReactNode
  height?: number
  className?: string
  /** Optional bordered-bottom toggle. Defaults to true. */
  bordered?: boolean
}

export const TopBar: React.FC<TopBarProps> = ({
  left,
  center,
  right,
  height = 48,
  className,
  bordered = true,
}) => {
  // Layout-pref opt-out — if the user picked "Top bar: Hidden" in the
  // customise dialog, render nothing. Cheaper than display:none
  // because we also skip the slot React subtrees + their effects.
  const { layout } = useShellPrefs()
  if (layout.topBar === 'hide') return null

  return (
    <header
      className={cn(
        'shell-topbar flex items-center px-3 gap-3 flex-shrink-0',
        'bg-[var(--shell-workbench-bg)] text-[var(--shell-workbench-fg)]',
        bordered && 'border-b border-[var(--shell-border)]',
        className,
      )}
      style={{ height }}
      role="banner"
    >
      <div className="flex items-center gap-2 flex-shrink-0">{left}</div>
      <div className="flex-1 flex items-center justify-center min-w-0">{center}</div>
      <div className="flex items-center gap-1.5 flex-shrink-0">{right}</div>
    </header>
  )
}
