'use client'

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { LayoutGrid, ArrowLeftRight } from 'lucide-react'
import { useYahyaMode, type YahyaMode } from '../../hooks/useYahyaMode'
import { YahyaPetalIcon } from './YahyaMarks'

// Tiny local class joiner so this component doesn't pull a host alias.
function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/**
 * ModeSwitcher — single-button mode toggle, "current state" semantics.
 *
 * Renders ONE button that displays the *current* mode (icon + label
 * match where you are right now). A small swap glyph on the right
 * signals "this is a toggle", and the tooltip names the destination
 * ("Switch to Workspace"). Click flips the mode.
 *
 * Earlier iterations:
 *   1. Segmented pill (both labels visible, sliding capsule). Clear,
 *      but doubled the topbar real estate to express state the rest
 *      of the chrome already showed.
 *   2. Single button showing the TARGET mode. Tight, but ambiguous —
 *      a user seeing "Workspace" couldn't tell whether they were *in*
 *      Workspace or being offered it, so it fought the "what I see =
 *      what I am" instinct.
 *
 * This iteration takes the theme-toggle pattern (🌙 "Dark mode" → click
 * flips) which users already understand: the label names current state,
 * the swap glyph + tooltip name the action.
 *
 * Stays layout-agnostic — host positions it (AppShellHeader centers it
 * in the topbar; LauncherFallback does the same).
 */
export const ModeSwitcher: React.FC = () => {
  const mode = useYahyaMode((s) => s.mode)
  const setMode = useYahyaMode((s) => s.setMode)
  // Honour OS-level reduced-motion. When set we skip the periodic
  // nudge entirely; hover rotation still runs because it's a direct
  // intent gesture, not ambient animation.
  const reducedMotion = useReducedMotion()

  const isYahya = mode === 'yahya'
  const otherMode: YahyaMode = isYahya ? 'workspace' : 'yahya'

  return (
    <button
      type="button"
      onClick={() => setMode(otherMode)}
      title={isYahya ? 'Switch to Workspace — full UI + assistant' : 'Switch to Yahya — chat-only'}
      aria-label={isYahya ? 'Switch to Workspace' : 'Switch to Yahya'}
      className={cn(
        // Same h-7 px-3 text-sm proportions as the prior pill so the
        // topbar's vertical rhythm doesn't shift when this swaps in.
        // transition-all so the colour change between modes animates
        // as one smooth crossfade rather than a hard swap.
        'group inline-flex h-7 items-center gap-1.5 rounded-full ps-3 pe-2.5 text-sm font-medium leading-none tracking-tight transition-all duration-300 [&_svg]:shrink-0',
        // Per-state size override for the *leading* icon (Yahya petal
        // or LayoutGrid). The trailing swap glyph is sized separately
        // below so it stays visually quieter than the mode mark.
        '[&>:first-child]:size-[1.05em]',
        isYahya
          ? 'text-white hover:brightness-110'
          : 'text-foreground/75 hover:text-foreground bg-foreground/[0.07] hover:bg-foreground/[0.10] backdrop-blur-sm',
      )}
      style={
        isYahya
          ? {
              // Refined copper→mauve gradient — kept in sync with the
              // ConversationSidebar "New chat" button so every Yahya
              // brand surface uses one palette.
              background:
                'linear-gradient(135deg, #D97757 0%, #C26B7A 55%, #9F6BC9 100%)',
              boxShadow:
                '0 4px 14px -6px rgba(194, 107, 122, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.06) inset',
            }
          : undefined
      }
    >
      {/* Mode mark — sized via the `[&>:first-child]:size-[1.05em]`
          selector above so it tracks the label's cap-height. */}
      {isYahya ? <YahyaPetalIcon /> : <LayoutGrid strokeWidth={2.25} />}

      <span className="hidden sm:inline">
        {isYahya ? 'Yahya' : 'Workspace'}
      </span>

      {/* Swap glyph — small, low-contrast, brightens on hover to
          telegraph the action. Two coordinated animations make it
          read clearly as a toggle even on first sight:
            1. A periodic gentle left-right wiggle every ~6s catches
               the user's eye without becoming distracting noise. The
               easing returns to rest so the icon doesn't look "off"
               between cycles.
            2. A 180° spin on group-hover gives the affordance a
               direct intent gesture — "you're about to swap".
          When the OS prefers reduced motion we drop the ambient
          wiggle but keep the hover gesture (which only fires on user
          intent). */}
      <motion.span
        className="inline-flex"
        animate={reducedMotion ? undefined : {
          rotate: [0, 10, -10, 6, -6, 0],
          x: [0, 1.5, -1.5, 1, -1, 0],
        }}
        transition={reducedMotion ? undefined : {
          duration: 1.1,
          ease: 'easeInOut',
          repeat: Infinity,
          repeatDelay: 5,
        }}
        whileHover={{ rotate: 180 }}
        // Hover overrides the ambient loop with a snappier spin —
        // 250ms feels like a deliberate flip without dragging on.
        whileTap={{ scale: 0.92 }}
      >
        <ArrowLeftRight
          className={cn(
            'size-3 transition-opacity duration-200',
            isYahya
              ? 'text-white/55 group-hover:text-white/85'
              : 'text-foreground/40 group-hover:text-foreground/70',
          )}
          strokeWidth={2.25}
        />
      </motion.span>
    </button>
  )
}

export type { YahyaMode }
