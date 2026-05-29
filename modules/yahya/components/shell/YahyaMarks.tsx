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

interface YahyaPetalsProps {
  size: number
  petalRx: number
  petalRy: number
  centerR: number
  opacity: number
}

function YahyaPetals({ size, petalRx, petalRy, centerR, opacity }: YahyaPetalsProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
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
