import React from 'react'

interface ViewPageProps {
  /** View title */
  title: string
  /** Whether the view fills available height (kanban) vs natural flow (list) */
  fillHeight?: boolean
  /** Top bar: right-side actions (search, switcher, create, etc.) */
  topBarActions?: React.ReactNode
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
 *  │                                      │
 *  │  Content (list, kanban, etc.)        │  ← scrollable content area
 *  │                                      │
 *  ├──────────────────────────────────────┤
 *  │ Bottom Bar: pagination / status      │  ← fixed at bottom
 *  └──────────────────────────────────────┘
 */
export const ViewPage: React.FC<ViewPageProps> = ({
  title,
  fillHeight = false,
  topBarActions,
  bottomBar,
  children,
}) => {
  const outerClass = fillHeight
    ? 'flex flex-col h-[calc(100vh-7rem)] w-full min-w-0 overflow-hidden'
    : 'flex flex-col w-full min-w-0 gap-4'

  return (
    <div className={outerClass}>
      {/* Top Bar — always visible, never scrolls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between shrink-0 min-w-0">
        <h1 className="text-2xl font-bold">{title}</h1>
        {topBarActions && (
          <div className="flex items-center gap-2 flex-wrap">
            {topBarActions}
          </div>
        )}
      </div>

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
