import React from 'react'
import { cn } from '@/lib/utils'

/**
 * Workbench — the content column that hosts the WorkbenchHeader,
 * ViewToolbar, and the active view. Just a flex column with the
 * workbench surface tokens applied.
 *
 *   <Workbench>
 *     <WorkbenchHeader … />
 *     <ViewToolbar … />
 *     <ActiveView />
 *   </Workbench>
 *
 * Shells that want a different vertical composition (e.g. tabs on
 * the bottom, toolbar on the side) can skip this primitive entirely —
 * it's not load-bearing, just a convenience wrapper.
 */

export interface WorkbenchProps {
  children: React.ReactNode
  className?: string
}

export const Workbench: React.FC<WorkbenchProps> = ({ children, className }) => {
  return (
    <main
      className={cn(
        'flex-1 flex flex-col min-w-0 overflow-hidden',
        'bg-[var(--shell-workbench-bg)] text-[var(--shell-workbench-fg)]',
        className,
      )}
    >
      {children}
    </main>
  )
}

/** Inner scroll-container most views will want as the body. */
export const WorkbenchBody: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => {
  return <div className={cn('flex-1 overflow-auto', className)}>{children}</div>
}
