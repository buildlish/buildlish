'use client'

import React from 'react'
import { Sparkles, LayoutGrid } from 'lucide-react'
import { useYahyaMode, type YahyaMode } from '../../hooks/useYahyaMode'

// Tiny local class joiner so this component doesn't pull a host alias.
function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/**
 * ModeSwitcher — segmented pill that flips between the Yahya chat
 * surface and the conventional workspace shell.
 *
 * The selected tab gets a sliding gradient capsule (framer would be
 * heavier here than the simple absolute-positioned overlay we use
 * below) so the transition reads as a single object moving rather
 * than two buttons swapping state. Petal gradient on Yahya, neutral
 * surface on Workspace — matches the brand cue everywhere else.
 *
 * The whole switcher is meant to be center-aligned in the topbar.
 * Hosts position it explicitly (e.g. absolute centered) — the
 * component itself stays layout-agnostic.
 */
export const ModeSwitcher: React.FC = () => {
  const mode = useYahyaMode((s) => s.mode)
  const setMode = useYahyaMode((s) => s.setMode)

  const isYahya = mode === 'yahya'

  return (
    <div
      role="tablist"
      aria-label="Interaction mode"
      // No outer border — relies on the translucent track for
      // separation. Border was making the pill read as a chip rather
      // than a segmented control. p-[3px] tightens the gap between
      // the active capsule edge and the pill rim.
      className="relative inline-flex items-center rounded-full p-[3px] bg-foreground/[0.07] backdrop-blur-sm"
    >
      {/* Sliding active capsule. Sits BEHIND the tabs and animates
          left ↔ right on mode change. Geometry is symmetric:
            • Yahya capsule  → `left-[3px]`, width `50% - 3px`
            • Workspace      → `left-1/2`,    width `50% - 3px`
          Right edge of Workspace = 50% + 50% - 3px = 100% - 3px,
          which matches the container's right padding. So both
          capsules fit flush inside the padded track with no gap. */}
      <span
        aria-hidden
        className={cn(
          'absolute top-[3px] bottom-[3px] w-[calc(50%-3px)] rounded-full transition-all duration-300 ease-out',
          isYahya ? 'left-[3px]' : 'left-1/2',
          // Workspace active = subtle elevated surface against the
          // translucent track. No shadow — the brightness step alone
          // reads as elevation without adding outline-looking edges.
          !isYahya && 'bg-foreground/[0.12]',
        )}
        style={
          isYahya
            ? {
                background:
                  'linear-gradient(135deg, #FF6B5A, #FFA055 35%, #818CF8)',
                boxShadow:
                  '0 4px 14px -4px rgba(255, 107, 90, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.08) inset',
              }
            : undefined
        }
      />

      <ModeTab
        active={isYahya}
        onClick={() => setMode('yahya')}
        icon={<Sparkles className="h-3 w-3" />}
        label="Yahya"
        title="Yahya — chat-only"
        // White always reads on the petal gradient regardless of theme.
        activeClassName="text-white"
      />
      <ModeTab
        active={!isYahya}
        onClick={() => setMode('workspace')}
        icon={<LayoutGrid className="h-3 w-3" />}
        label="Workspace"
        title="Workspace — full UI + assistant"
        activeClassName="text-foreground"
      />
    </div>
  )
}

interface ModeTabProps {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
  title: string
  /** Color applied when this tab is the active one. The sliding
   *  capsule already provides the background — we only swap text. */
  activeClassName: string
}

function ModeTab({ active, onClick, icon, label, title, activeClassName }: ModeTabProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      title={title}
      className={cn(
        // Sit ABOVE the sliding capsule. Tighter px-2.5 + smaller
        // text so the pill stays compact in the topbar.
        'relative z-10 inline-flex items-center justify-center gap-1.5 h-6 px-2.5 rounded-full text-[11.5px] font-medium tracking-tight transition-colors duration-200',
        active ? activeClassName : 'text-foreground/55 hover:text-foreground/80',
      )}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}

export type { YahyaMode }
