import type { ComponentType, ReactNode } from 'react'

/**
 * SidebarSectionRegistry — drives the content of the second column in
 * triple-column shells (the ContextSidebar). Each rail item can have
 * its own set of sidebar sections — sections register themselves
 * against a `railId` so the ContextSidebar primitive renders only the
 * sections that match the currently-active rail.
 *
 * Two registration modes:
 *
 *   1. Simple list: pass `items` — a flat array the primitive renders
 *      as buttons. Best for "Inbox / Replies / My Tasks" style links.
 *
 *      SidebarSectionRegistry.register({
 *        id: 'home.shortcuts',
 *        railId: 'home',
 *        label: 'Home',
 *        items: [
 *          { id: 'inbox',    label: 'Inbox',    icon: Inbox },
 *          { id: 'replies',  label: 'Replies',  icon: MessageSquare },
 *          { id: 'my-tasks', label: 'My Tasks', icon: ListChecks },
 *        ],
 *      })
 *
 *   2. Custom renderer: pass `render` — a function returning ReactNode.
 *      Use for tree views, virtualised lists, drag-and-drop pickers,
 *      anything beyond a flat link list.
 *
 *      SidebarSectionRegistry.register({
 *        id: 'home.spaces',
 *        railId: 'home',
 *        label: 'Spaces',
 *        collapsible: true,
 *        render: () => <SpacesTree />,
 *      })
 *
 * The primitive will render `label` as a section header when present
 * and respect `collapsible` + `defaultExpanded`.
 */

export interface SidebarItem {
  id: string
  label: string
  icon?: ComponentType<{ className?: string; size?: number }> | string
  badge?: string | number
  /** Lower numbers sort first. */
  sequence?: number
  /** Optional href. The primitive emits an onActivate event regardless. */
  href?: string
  /** Show only when this returns true. */
  visibility?: (ctx: SidebarSectionContext) => boolean
  /** Children for nested items (folders, projects under a space, etc.). */
  children?: SidebarItem[]
}

export interface SidebarSectionContext {
  personaCode?: string | null
  railId?: string | null
  [key: string]: any
}

export interface SidebarSection {
  /** Stable id — also used for collapse-state persistence. */
  id: string
  /** Which rail this section belongs to. Match against the active
   *  rail id from `useWorkbenchStore`. Use `'*'` to render on every rail. */
  railId: string
  /** Optional header label. */
  label?: string
  /** Optional header icon. */
  icon?: ComponentType<{ className?: string; size?: number }> | string
  /** Ordering within a rail — lower numbers float to the top. */
  sequence?: number
  /** Collapsible header — primitive renders a chevron. */
  collapsible?: boolean
  defaultExpanded?: boolean
  /** Optional gate — return false to hide. */
  visibility?: (ctx: SidebarSectionContext) => boolean
  /** Simple list mode. */
  items?: SidebarItem[]
  /** Custom-render mode — used for trees, drag handles, etc. */
  render?: (ctx: SidebarSectionContext) => ReactNode
  /** Module that registered this section. */
  module?: string
}

class _SidebarSectionRegistry {
  private sections = new Map<string, SidebarSection>()

  register(section: SidebarSection): void {
    this.sections.set(section.id, section)
  }

  unregister(id: string): boolean {
    return this.sections.delete(id)
  }

  all(): SidebarSection[] {
    return Array.from(this.sections.values())
  }

  /** Resolve sections for the active rail. */
  resolve(railId: string | null | undefined, ctx: SidebarSectionContext = {}): SidebarSection[] {
    const cx = { ...ctx, railId: railId ?? null }
    return this.all()
      .filter((s) => s.railId === railId || s.railId === '*')
      .filter((s) => (s.visibility ? s.visibility(cx) : true))
      .sort((a, b) => (a.sequence ?? 100) - (b.sequence ?? 100))
  }

  has(id: string): boolean {
    return this.sections.has(id)
  }

  reset(): void {
    this.sections.clear()
  }
}

export const SidebarSectionRegistry = new _SidebarSectionRegistry()
