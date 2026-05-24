import React from 'react'
import * as LucideIcons from 'lucide-react'
import { useWorkbenchStore } from '../hooks/useWorkbenchStore'
import { cn } from '@/lib/utils'

/**
 * WorkbenchHeader — the strip directly above the active view, where
 * the breadcrumb, view-type tabs, and right-side actions live.
 *
 * Three slots:
 *
 *   • breadcrumb   — left side, route description ("Team Space / Project 1")
 *   • tabs         — center-left, view-type switcher (List / Board / Calendar…)
 *   • actions      — right side, contextual buttons (Agents, Automate, Share)
 *
 * Tabs are passive — they read `activeTabId` from the workbench store
 * and call `setTab` on click. Shells decide which tabs to render
 * (typically derived from the active sidebar item's available view
 * types).
 *
 *   <WorkbenchHeader
 *     breadcrumb={<Breadcrumb path={['Team Space', 'Project 1']} />}
 *     tabs={[
 *       { id: 'list',     label: 'List',     icon: 'list' },
 *       { id: 'board',    label: 'Board',    icon: 'columns' },
 *       { id: 'calendar', label: 'Calendar', icon: 'calendar' },
 *     ]}
 *     actions={<><AgentsButton /><AskAIButton /><ShareButton /></>}
 *   />
 */

export interface WorkbenchTab {
  id: string
  label: string
  icon?: React.ComponentType<{ className?: string; size?: number }> | string
  badge?: string | number
  disabled?: boolean
}

export interface WorkbenchHeaderProps {
  breadcrumb?: React.ReactNode
  tabs?: WorkbenchTab[]
  /** Optional "+ View" button at the end of the tabs row. */
  onAddTab?: () => void
  actions?: React.ReactNode
  height?: number
  bordered?: boolean
  className?: string
}

function resolveIcon(icon?: WorkbenchTab['icon']) {
  if (!icon) return null
  if (typeof icon !== 'string') return icon
  const pascal = icon.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  return (LucideIcons as any)[pascal] || null
}

export const WorkbenchHeader: React.FC<WorkbenchHeaderProps> = ({
  breadcrumb,
  tabs,
  onAddTab,
  actions,
  height = 44,
  bordered = true,
  className,
}) => {
  const activeId = useWorkbenchStore((s) => s.activeTabId)
  const setTab   = useWorkbenchStore((s) => s.setTab)

  return (
    <div
      className={cn(
        'flex items-center px-3 gap-3 flex-shrink-0',
        'bg-[var(--shell-workbench-bg)] text-[var(--shell-workbench-fg)]',
        bordered && 'border-b border-[var(--shell-border)]',
        className,
      )}
      style={{ height }}
    >
      {breadcrumb && <div className="flex items-center gap-1.5 text-[13px] text-[var(--shell-muted)] min-w-0">{breadcrumb}</div>}

      {tabs && tabs.length > 0 && (
        <div className="flex items-center gap-0.5 flex-1 min-w-0 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = resolveIcon(tab.icon)
            const active = tab.id === activeId
            return (
              <button
                key={tab.id}
                type="button"
                disabled={tab.disabled}
                onClick={() => setTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[13px]',
                  'transition-colors duration-100',
                  active
                    ? 'bg-[var(--shell-rail-active-bg)] text-[var(--shell-fg)] font-medium'
                    : 'text-[var(--shell-muted)] hover:text-[var(--shell-fg)] hover:bg-[var(--shell-rail-active-bg)]',
                  tab.disabled && 'opacity-40 cursor-not-allowed',
                )}
              >
                {Icon && <Icon size={13} />}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="text-[10px] tabular-nums px-1 py-0.5 rounded bg-[var(--shell-border)] text-[var(--shell-muted)]">
                    {tab.badge}
                  </span>
                )}
              </button>
            )
          })}
          {onAddTab && (
            <button
              type="button"
              onClick={onAddTab}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[13px] text-[var(--shell-muted)] hover:text-[var(--shell-fg)] hover:bg-[var(--shell-rail-active-bg)]"
            >
              <LucideIcons.Plus size={13} /> View
            </button>
          )}
        </div>
      )}

      {actions && <div className="flex items-center gap-1.5 flex-shrink-0 ml-auto">{actions}</div>}
    </div>
  )
}

/** Tiny composable breadcrumb — most shells will want this default. */
export const Breadcrumb: React.FC<{ path: Array<string | { label: string; href?: string }> }> = ({ path }) => {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[13px] min-w-0">
      {path.map((node, i) => {
        const label = typeof node === 'string' ? node : node.label
        const href  = typeof node === 'string' ? undefined : node.href
        return (
          <React.Fragment key={i}>
            {i > 0 && <span className="text-[var(--shell-muted)]">/</span>}
            {href ? (
              <a href={href} className="hover:text-[var(--shell-fg)] truncate">{label}</a>
            ) : (
              <span className={cn('truncate', i === path.length - 1 ? 'text-[var(--shell-fg)] font-medium' : 'text-[var(--shell-muted)]')}>
                {label}
              </span>
            )}
          </React.Fragment>
        )
      })}
    </nav>
  )
}
