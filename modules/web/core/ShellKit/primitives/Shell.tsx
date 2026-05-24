import React from 'react'
import { cn } from '@/lib/utils'

/**
 * Shell — the top-level layout container shells assemble.
 *
 * It does almost nothing on purpose: a single flex row with optional
 * theme-class hook, full viewport height, and a CSS-vars surface
 * baseline. Every shell composes IconRail + ContextSidebar + Workbench
 * (or whatever subset they want) as children of this container.
 *
 *   <Shell theme="workbench-dark">
 *     <IconRail />
 *     <ContextSidebar />
 *     <Workbench>
 *       <WorkbenchHeader />
 *       <ViewToolbar />
 *       <ActiveView />
 *     </Workbench>
 *   </Shell>
 *
 * The CSS-vars baseline is intentionally minimal in PR #1 — the full
 * Theme Kit (PR #3) replaces these with the open-design vendor tokens.
 */

export interface ShellProps {
  children: React.ReactNode
  /** Optional theme class — e.g. 'theme-stripe', 'theme-linear'. The
   *  Theme Kit (PR #3) will replace these with a ThemeProvider. */
  theme?: string
  /** Override the surface tone — defaults to 'auto' (respects
   *  prefers-color-scheme + the theme class). */
  tone?: 'auto' | 'light' | 'dark'
  className?: string
}

export const Shell: React.FC<ShellProps> = ({ children, theme, tone = 'auto', className }) => {
  const toneClass = tone === 'dark' ? 'dark' : tone === 'light' ? '' : ''

  return (
    <div
      className={cn(
        'h-screen w-screen flex overflow-hidden',
        // CSS-vars baseline. Theme Kit will replace via ThemeProvider.
        'bg-[var(--shell-bg,#0e0e11)] text-[var(--shell-fg,#e4e4e7)]',
        theme,
        toneClass,
        className,
      )}
      style={{
        // Default tokens for the dark workbench look. Reference shells
        // override per-shell; Theme Kit later replaces this with full
        // open-design token blocks.
        '--shell-bg':              '#0a0a0c',
        '--shell-fg':              '#e4e4e7',
        '--shell-muted':           '#a1a1aa',
        '--shell-border':          'rgba(255, 255, 255, 0.06)',
        '--shell-rail-bg':         '#0a0a0c',
        '--shell-rail-fg':         '#a1a1aa',
        '--shell-rail-active-bg':  'rgba(255, 255, 255, 0.06)',
        '--shell-rail-active-fg':  '#fafafa',
        '--shell-sidebar-bg':      '#111114',
        '--shell-sidebar-fg':      '#d4d4d8',
        '--shell-sidebar-active':  'rgba(255, 255, 255, 0.06)',
        '--shell-workbench-bg':    '#0e0e11',
        '--shell-workbench-fg':    '#e4e4e7',
        '--shell-accent':          '#7c3aed',
        '--shell-accent-fg':       '#ffffff',
      } as React.CSSProperties}
    >
      {children}
    </div>
  )
}
