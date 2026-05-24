import React, { useState } from 'react'
import * as LucideIcons from 'lucide-react'
import { ChevronDown, ChevronRight, Plus } from 'lucide-react'
import { SidebarSectionRegistry, type SidebarSection, type SidebarItem } from '../registries/SidebarSectionRegistry'
import { useWorkbenchStore } from '../hooks/useWorkbenchStore'
import { cn } from '@/lib/utils'

/**
 * ContextSidebar — the second column. Renders the sections registered
 * against the currently-active rail item.
 *
 * Two render paths per section:
 *   1. `items[]`   → flat list of links
 *   2. `render()`  → arbitrary ReactNode (trees, drag handles, etc.)
 *
 * Section headers are collapsible when `collapsible` is true. Collapse
 * state is component-local for now; persistence (per-user, in the
 * preferences store) lands in PR #2 of the kit.
 *
 *   <ContextSidebar width={260} header={<SearchBar />} footer={<NewSpaceButton />} />
 *
 * Shells that want a non-standard sidebar (drag-and-drop reorder,
 * virtualised tree, multi-pane) should compose this primitive with
 * their own outer chrome, or register a `render` section that owns
 * the entire body.
 */

export interface ContextSidebarProps {
  /** Width in px. Defaults to 260 (matches ClickUp). */
  width?: number
  /** Optional header rendered above the section list — search, create
   *  button, breadcrumb. Shells composed of this primitive use this
   *  slot for whatever floats above the sections. */
  header?: React.ReactNode
  /** Optional footer rendered under the section list — e.g. "New space",
   *  "Invite teammates", a workspace switcher. */
  footer?: React.ReactNode
  /** Optional context — passed to section visibility predicates and
   *  custom renderers. */
  context?: Record<string, any>
  className?: string
}

function resolveIcon(icon?: string | React.ComponentType<{ className?: string; size?: number }>) {
  if (!icon) return null
  if (typeof icon !== 'string') return icon
  const pascal = icon.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  return (LucideIcons as any)[pascal] || null
}

export const ContextSidebar: React.FC<ContextSidebarProps> = ({
  width = 260,
  header,
  footer,
  context,
  className,
}) => {
  const railId      = useWorkbenchStore((s) => s.activeRailId)
  const activeId    = useWorkbenchStore((s) => s.activeSidebarId)
  const setSidebar  = useWorkbenchStore((s) => s.setSidebar)

  const sections = SidebarSectionRegistry.resolve(railId, context)

  if (sections.length === 0 && !header && !footer) return null

  return (
    <aside
      className={cn(
        'flex flex-col flex-shrink-0 border-r overflow-hidden',
        'bg-[var(--shell-sidebar-bg)] border-[var(--shell-border)] text-[var(--shell-sidebar-fg)]',
        className,
      )}
      style={{ width }}
      aria-label="Context navigation"
    >
      {header && (
        <div className="flex-shrink-0 px-3 pt-3 pb-2 border-b border-[var(--shell-border)]">{header}</div>
      )}

      <div className="flex-1 overflow-y-auto py-2 px-2 space-y-1">
        {sections.map((section) => (
          <SectionView
            key={section.id}
            section={section}
            activeId={activeId}
            onSelect={setSidebar}
            context={context}
          />
        ))}
      </div>

      {footer && (
        <div className="flex-shrink-0 border-t border-[var(--shell-border)] p-2">{footer}</div>
      )}
    </aside>
  )
}

const SectionView: React.FC<{
  section: SidebarSection
  activeId: string | null
  onSelect: (id: string) => void
  context?: Record<string, any>
}> = ({ section, activeId, onSelect, context }) => {
  const [open, setOpen] = useState(section.defaultExpanded ?? true)
  const Icon = resolveIcon(section.icon)

  const header = section.label ? (
    <button
      type="button"
      onClick={() => section.collapsible && setOpen((v) => !v)}
      className={cn(
        'w-full flex items-center gap-1.5 px-2 py-1 text-[11px] uppercase tracking-[0.08em] font-semibold text-[var(--shell-muted)]',
        section.collapsible ? 'hover:text-[var(--shell-fg)]' : 'cursor-default',
      )}
    >
      {section.collapsible && (
        open ? <ChevronDown size={11} /> : <ChevronRight size={11} />
      )}
      {Icon && <Icon size={12} className="opacity-70" />}
      <span>{section.label}</span>
    </button>
  ) : null

  if (section.collapsible && !open) return <>{header}</>

  const body = section.render
    ? section.render({ ...context, railId: section.railId })
    : (
      <ul className="space-y-0.5">
        {(section.items || []).map((item) => (
          <SidebarItemView key={item.id} item={item} activeId={activeId} onSelect={onSelect} depth={0} />
        ))}
      </ul>
    )

  return (
    <div className="space-y-1">
      {header}
      <div>{body}</div>
    </div>
  )
}

const SidebarItemView: React.FC<{
  item: SidebarItem
  activeId: string | null
  onSelect: (id: string) => void
  depth: number
}> = ({ item, activeId, onSelect, depth }) => {
  const Icon = resolveIcon(item.icon)
  const active = item.id === activeId
  const hasChildren = !!item.children?.length

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(item.id)}
        className={cn(
          'w-full text-left flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px]',
          'transition-colors duration-100',
          active
            ? 'bg-[var(--shell-sidebar-active)] text-[var(--shell-fg)]'
            : 'text-[var(--shell-sidebar-fg)] hover:bg-[var(--shell-sidebar-active)] hover:text-[var(--shell-fg)]',
        )}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {Icon && <Icon size={14} className="opacity-80 shrink-0" />}
        <span className="flex-1 truncate">{item.label}</span>
        {item.badge !== undefined && (
          <span className="text-[10px] tabular-nums px-1 py-0.5 rounded bg-[var(--shell-border)] text-[var(--shell-muted)]">
            {item.badge}
          </span>
        )}
      </button>
      {hasChildren && (
        <ul className="space-y-0.5">
          {item.children!.map((child) => (
            <SidebarItemView key={child.id} item={child} activeId={activeId} onSelect={onSelect} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  )
}

/** Tiny helper most shells will want above the sections — search box +
 *  a create button. Exported here so primitive consumers don't have to
 *  re-implement it. */
export const ContextSidebarHeader: React.FC<{
  title?: string
  onSearch?: (q: string) => void
  onCreate?: () => void
}> = ({ title = 'Home', onSearch, onCreate }) => {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[14px] font-semibold text-[var(--shell-fg)] flex-1 truncate">{title}</span>
      {onSearch && (
        <button
          type="button"
          onClick={() => onSearch('')}
          className="p-1 rounded hover:bg-[var(--shell-sidebar-active)] text-[var(--shell-muted)] hover:text-[var(--shell-fg)]"
          aria-label="Search"
        >
          <LucideIcons.Search size={14} />
        </button>
      )}
      {onCreate && (
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center gap-1 text-[12px] font-medium bg-[var(--shell-accent)] text-[var(--shell-accent-fg)] px-2 py-1 rounded-md hover:opacity-90"
        >
          <Plus size={12} /> Create
        </button>
      )}
    </div>
  )
}
