import React from 'react'
import * as LucideIcons from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * ViewToolbar — the row directly below WorkbenchHeader, holding the
 * per-view tweaks (group by, subtasks, columns) and the right-aligned
 * action chips (filter, closed, assignee, search, customize, add task).
 *
 * Two slots: `left` and `right`. The toolbar primitive is dumb — shells
 * decide what to render. Two small subcomponents are exported here so
 * shells don't have to re-style every chip:
 *
 *   • ChipButton  — the rounded pill button you see in ClickUp/Linear
 *   • PrimaryChip — same shape, accent-coloured (used for Group/Add)
 *
 *   <ViewToolbar
 *     left={
 *       <>
 *         <PrimaryChip icon="layers" label="Group: Status" onClick={…} />
 *         <ChipButton  icon="git-branch" label="Subtasks" onClick={…} />
 *         <ChipButton  icon="columns" label="Columns" onClick={…} />
 *       </>
 *     }
 *     right={
 *       <>
 *         <ChipButton icon="filter" label="Filter" onClick={…} />
 *         <ChipButton icon="user" label="Assignee" />
 *         <ChipButton icon="search" />
 *         <ChipButton icon="settings" label="Customize" />
 *         <PrimaryChip icon="plus" label="Add Task" />
 *       </>
 *     }
 *   />
 */

export interface ViewToolbarProps {
  left?: React.ReactNode
  right?: React.ReactNode
  height?: number
  bordered?: boolean
  className?: string
}

export const ViewToolbar: React.FC<ViewToolbarProps> = ({
  left,
  right,
  height = 44,
  bordered = true,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex items-center px-3 gap-2 flex-shrink-0',
        'bg-[var(--shell-workbench-bg)] text-[var(--shell-workbench-fg)]',
        bordered && 'border-b border-[var(--shell-border)]',
        className,
      )}
      style={{ height }}
    >
      <div className="flex items-center gap-1.5 flex-1 min-w-0 overflow-x-auto">{left}</div>
      <div className="flex items-center gap-1.5 flex-shrink-0">{right}</div>
    </div>
  )
}

// ─── Chip subcomponents — shared shape so shells stay consistent ────

function resolveIcon(icon?: string | React.ComponentType<{ className?: string; size?: number }>) {
  if (!icon) return null
  if (typeof icon !== 'string') return icon
  const pascal = icon.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  return (LucideIcons as any)[pascal] || null
}

export interface ChipButtonProps {
  icon?: string | React.ComponentType<{ className?: string; size?: number }>
  label?: string
  onClick?: () => void
  active?: boolean
  disabled?: boolean
  badge?: string | number
  /** Tooltip when no label is shown. */
  title?: string
  variant?: 'default' | 'primary' | 'ghost'
  className?: string
}

export const ChipButton: React.FC<ChipButtonProps> = ({
  icon, label, onClick, active, disabled, badge, title, variant = 'default', className,
}) => {
  const Icon = resolveIcon(icon)
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title || label}
      className={cn(
        'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12.5px] font-medium',
        'transition-colors duration-100',
        variant === 'primary'
          ? 'bg-[var(--shell-accent)] text-[var(--shell-accent-fg)] hover:opacity-90'
          : variant === 'ghost'
          ? 'text-[var(--shell-muted)] hover:text-[var(--shell-fg)] hover:bg-[var(--shell-rail-active-bg)]'
          : active
          ? 'bg-[var(--shell-rail-active-bg)] text-[var(--shell-fg)] ring-1 ring-[var(--shell-border)]'
          : 'border border-[var(--shell-border)] text-[var(--shell-muted)] hover:text-[var(--shell-fg)] hover:bg-[var(--shell-rail-active-bg)]',
        disabled && 'opacity-40 cursor-not-allowed',
        className,
      )}
    >
      {Icon && <Icon size={13} />}
      {label && <span>{label}</span>}
      {badge !== undefined && (
        <span className="text-[10px] tabular-nums px-1 py-0.5 rounded bg-[var(--shell-border)] text-[var(--shell-muted)]">
          {badge}
        </span>
      )}
    </button>
  )
}

/** Primary-variant alias — keeps view code declarative. */
export const PrimaryChip: React.FC<Omit<ChipButtonProps, 'variant'>> = (props) => (
  <ChipButton {...props} variant="primary" />
)
