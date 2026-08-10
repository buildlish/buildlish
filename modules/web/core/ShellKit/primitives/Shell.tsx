import React from 'react'
import { cn } from '@/lib/utils'
import { useShellPrefs } from '../hooks/useShellPrefs'

/**
 * Shell — the top-level layout container shells assemble.
 *
 * Owns the CSS-vars surface every primitive in the kit reads from.
 * Also the binding point for `useLayoutPrefs()` (sidebar position /
 * top-bar visibility / density) so the customise-navigation dialog
 * actually flips the chrome instead of just recording preferences.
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
 * Layout-pref wiring:
 *
 *   • `data-sidebar` flips `flex-direction` so right-side becomes
 *     row-reverse. Children render in author order; CSS handles the
 *     visual swap. No component needs to know about it.
 *   • `data-density` exposes a multiplier via `--shell-density-scale`
 *     that primitives use for padding / gap (default scale=1, compact
 *     0.75, spacious 1.25). Anything reading `space-(--shell-…)`
 *     tokens picks it up automatically.
 *   • `data-topbar="hide"` lets shells conditionally render the top
 *     bar with `[data-topbar="hide"] .shell-topbar { display: none }`
 *     in their own stylesheet, OR a primitive can check the attr
 *     directly via `useLayoutPrefs()`.
 *
 * The CSS-vars baseline is intentionally minimal — the full Theme Kit
 * replaces these with the open-design vendor tokens via ThemeProvider.
 */

export interface ShellProps {
  children: React.ReactNode
  /** Optional theme class — e.g. 'theme-stripe', 'theme-linear'. The
   *  Theme Kit will replace these with a ThemeProvider. */
  theme?: string
  /** Override the surface tone — defaults to 'auto' (respects
   *  prefers-color-scheme + the theme class). */
  tone?: 'auto' | 'light' | 'dark'
  className?: string
  /** Opt out of consuming useLayoutPrefs — useful for previews,
   *  test harnesses, and the customisation dialog's own swatches. */
  ignoreUserLayout?: boolean
}

const DENSITY_SCALE: Record<string, string> = {
  compact: '0.75',
  comfortable: '1',
  spacious: '1.25',
}

export const Shell: React.FC<ShellProps> = ({ children, theme, tone = 'auto', className, ignoreUserLayout }) => {
  const toneClass = tone === 'dark' ? 'dark' : tone === 'light' ? '' : ''
  // useShellPrefs is safe to call unconditionally — it returns
  // defaults when no preferences row exists. `ignoreUserLayout`
  // remains useful for shell PREVIEWS (the dialog itself) that need
  // a stable render regardless of the live prefs.
  const { layout } = useShellPrefs()
  const effective = ignoreUserLayout
    ? { sidebar: 'left' as const, topBar: 'show' as const, density: 'comfortable' as const }
    : layout

  return (
    <div
      data-sidebar={effective.sidebar}
      data-topbar={effective.topBar}
      data-density={effective.density}
      className={cn(
        'h-screen w-screen flex overflow-hidden',
        // CSS-vars baseline. Theme Kit will replace via ThemeProvider.
        'bg-[var(--shell-bg,#0e0e11)] text-[var(--shell-fg,#e4e4e7)]',
        // Sidebar right → reverse the flex direction. Children render
        // in author order; only the visual layout flips.
        effective.sidebar === 'right' && 'flex-row-reverse',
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
        // Density multiplier — primitives compose this into padding/gap
        // via `calc(var(--shell-base-pad) * var(--shell-density-scale))`.
        '--shell-density-scale':   DENSITY_SCALE[effective.density] ?? '1',
        // Convenience var so non-flex consumers can read the side too.
        '--shell-sidebar-side':    effective.sidebar,
      } as React.CSSProperties}
    >
      {children}
    </div>
  )
}
