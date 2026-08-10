'use client'

import React from 'react'

/**
 * Shared inline marks for Yahya surfaces. Lives in its own file so
 * every Yahya chat surface and topbar pulls from one source — no
 * more copies of the same petal SVG drifting apart.
 */

const HUES = ['#FF6B5A', '#FFA055', '#FFC93C', '#2DD4BF', '#7DD3FC', '#818CF8']

/** Header mark — small petal + the word "Yahya" inline. */
export function YahyaHeaderMark() {
  return (
    <div className="flex items-center gap-2">
      <YahyaPetals size={22} petalRx={14} petalRy={22} centerR={10} opacity={0.92} />
      <span className="text-sm font-semibold">Yahya</span>
    </div>
  )
}

/** Hero mark — the larger centered petal used in empty states. */
export function YahyaHeroMark({ size = 64 }: { size?: number }) {
  return (
    <div className="mx-auto" style={{ width: size, height: size }}>
      <YahyaPetals size={size} petalRx={16} petalRy={26} centerR={11} opacity={0.95} />
    </div>
  )
}

/**
 * Icon-sized petal mark for inline use next to a label (mode switcher,
 * menu items, etc.). Renders as a single <svg> at 1em so it scales
 * with the parent's font-size — no per-call px wiring needed, and the
 * host's `[&_svg]:size-…` selector keeps working unchanged.
 *
 * Always slow-spinning — gives Yahya's mark a "live" feel that
 * differentiates it from static lucide icons in the same chrome.
 * 12s/turn reads as ambient motion rather than a loading spinner.
 *
 * Petal geometry is dialled in for tiny sizes: thinner petalRx + a
 * smaller centerR keeps each colour distinguishable at ~14px instead
 * of muddying into one blob.
 */
export function YahyaPetalIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="1em"
      height="1em"
      viewBox="0 0 100 100"
      aria-hidden="true"
      style={{
        animation: 'spin 12s linear infinite',
        transformOrigin: '50% 50%',
      }}
    >
      <g transform="translate(50 50)">
        {HUES.map((hex, i) => (
          <ellipse
            key={i}
            cx={0} cy={-26}
            rx={11}
            ry={20}
            fill={hex}
            transform={`rotate(${(i / HUES.length) * 360})`}
            opacity={0.95}
          />
        ))}
        <circle cx={0} cy={0} r={8} fill="white" />
      </g>
    </svg>
  )
}

interface YahyaPetalsProps {
  /** Pixel size for both width and height. Omit to render at 100% of
   *  the parent (used by `YahyaPetalIcon` so it scales with `1em`). */
  size?: number
  petalRx: number
  petalRy: number
  centerR: number
  opacity: number
}

function YahyaPetals({ size, petalRx, petalRy, centerR, opacity }: YahyaPetalsProps) {
  const dim = size ?? '100%'
  return (
    <svg width={dim} height={dim} viewBox="0 0 100 100" aria-hidden="true">
      <g transform="translate(50 50)">
        {HUES.map((hex, i) => (
          <ellipse
            key={i}
            cx={0} cy={-26}
            rx={petalRx}
            ry={petalRy}
            fill={hex}
            transform={`rotate(${(i / HUES.length) * 360})`}
            opacity={opacity}
          />
        ))}
        <circle cx={0} cy={0} r={centerR} fill="white" />
      </g>
    </svg>
  )
}
