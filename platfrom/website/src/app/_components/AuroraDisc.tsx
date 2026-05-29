/**
 * AuroraDisc — miniaturised version of the logo's four-quadrant mark.
 *
 * Used as a recurring brand motif throughout the marketing site —
 * section dots, list bullets, decorative flourishes. Same shape as the
 * favicon, so the eye learns "this is Buildlish" wherever it lands.
 *
 * The `letter` prop optionally carves a capital out of the disc as
 * negative space (matches the logo). Default is no letter — useful when
 * the disc is purely decorative at small sizes.
 */

import { AURORA } from '@/lib/brand'

interface AuroraDiscProps {
  size?: number
  letter?: string | null
  className?: string
}

export function AuroraDisc({ size = 32, letter = null, className = '' }: AuroraDiscProps) {
  const r = 50
  const id = `aurora-disc-${size}-${letter ?? 'blank'}`
  const gap = Math.max(1, size / 32)

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      aria-hidden="true"
    >
      {letter && (
        <defs>
          <mask id={id} maskUnits="userSpaceOnUse">
            <rect x="0" y="0" width="100" height="100" fill="white" />
            <text
              x="50"
              y="78"
              textAnchor="middle"
              fontFamily="Geist, 'SF Pro Display', 'Helvetica Neue', Arial, sans-serif"
              fontWeight={900}
              fontSize={80}
              fill="black"
            >
              {letter}
            </text>
          </mask>
        </defs>
      )}
      <g mask={letter ? `url(#${id})` : undefined}>
        <path
          fill={AURORA.coral}
          stroke="#ffffff"
          strokeWidth={gap}
          d={`M ${r},${r} L ${r},0 A ${r},${r} 0 0 0 0,${r} Z`}
        />
        <path
          fill={AURORA.marigold}
          stroke="#ffffff"
          strokeWidth={gap}
          d={`M ${r},${r} L 100,${r} A ${r},${r} 0 0 0 ${r},0 Z`}
        />
        <path
          fill={AURORA.mint}
          stroke="#ffffff"
          strokeWidth={gap}
          d={`M ${r},${r} L ${r},100 A ${r},${r} 0 0 0 100,${r} Z`}
        />
        <path
          fill={AURORA.iris}
          stroke="#ffffff"
          strokeWidth={gap}
          d={`M ${r},${r} L 0,${r} A ${r},${r} 0 0 0 ${r},100 Z`}
        />
      </g>
    </svg>
  )
}
