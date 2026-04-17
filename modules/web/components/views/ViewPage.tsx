import React from 'react'

interface ViewPageProps {
  /** View title */
  title: string
  /** Whether the view fills available height (kanban) vs natural flow (list) */
  fillHeight?: boolean
  /** Top bar: right-side actions (search, switcher, create, etc.) */
  topBarActions?: React.ReactNode
  /** Sub bar: search, filters — rendered between title and content */
  subBar?: React.ReactNode
  /** Bottom bar: pagination, status info */
  bottomBar?: React.ReactNode
  /** The main content area */
  children: React.ReactNode
}

/**
 * ViewPage provides a consistent page layout for all view types:
 *
 *  ┌──────────────────────────────────────┐
 *  │ Top Bar: Title          [actions]    │  ← fixed, never scrolls
 *  ├──────────────────────────────────────┤
 *  │ Sub Bar: search / filters            │  ← optional
 *  ├──────────────────────────────────────┤
 *  │                                      │
 *  │  Content (list, kanban, etc.)        │  ← scrollable content area
 *  │                                      │
 *  ├──────────────────────────────────────┤
 *  │ Bottom Bar: pagination / status      │  ← fixed at bottom
 *  └──────────────────────────────────────┘
 *
 * Uses CSS calc with --header-height token instead of magic "7rem".
 * The full-height calc accounts for: header + padding (top + bottom).
 */
export const ViewPage: React.FC<ViewPageProps> = ({
  title,
  fillHeight = false,
  topBarActions,
  subBar,
  bottomBar,
  children,
}) => {
  // fillHeight: header(3rem) + main padding-y top(1rem) + bottom(1rem) + gap overhead ≈ var(--header-height) + extra
  // Instead of fragile calc, use flex-1 inside a flex parent which is already constrained by AppShell.
  const outerClass = fillHeight
    ? 'flex flex-col h-full w-full min-w-0 overflow-hidden'
    : 'flex flex-col w-full min-w-0 gap-4'

  return (
    <div className={outerClass}>
      {/* Top Bar — always visible, never scrolls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between shrink-0 min-w-0">
        <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
        {topBarActions && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {topBarActions}
          </div>
        )}
      </div>

      {/* Sub Bar — search, filters (always visible, never scrolls) */}
      {subBar && <div className="shrink-0 animate-fade-in">{subBar}</div>}

      {/* Content Area */}
      {fillHeight ? (
        <div className="flex-1 min-h-0 overflow-hidden">
          {children}
        </div>
      ) : (
        <div className="flex-1 min-w-0 overflow-x-hidden">
          {children}
        </div>
      )}

      {/* Bottom Bar — fixed at bottom */}
      {bottomBar && (
        <div className="shrink-0 pt-2 min-w-0">
          {bottomBar}
        </div>
      )}
    </div>
  )
}
