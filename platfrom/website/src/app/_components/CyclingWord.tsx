'use client'

/**
 * CyclingWord — rotates through a list of things Buildlish builds.
 * Each word gets the next Aurora hue in rotation and animates in with
 * a soft fade-up. No sizer reserved — the line reflows naturally as
 * words swap, but since the headline is left-aligned and all words
 * are second-line-only, the reflow doesn't disturb anything around
 * the headline.
 */
import { useEffect, useState } from 'react'
import { AURORA, AURORA_ORDER } from '@/lib/brand'

const WORDS = [
  'Software.',
  'Portals.',
  'Internal tools.',
  'Dashboards.',
  'CRMs.',
  'Workflows.',
  'Admin panels.',
  'Back-office.',
  'APIs.',
] as const

const INTERVAL_MS = 2300

export function CyclingWord() {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((current) => (current + 1) % WORDS.length)
    }, INTERVAL_MS)
    return () => clearInterval(id)
  }, [])

  const hue = AURORA[AURORA_ORDER[index % AURORA_ORDER.length]]
  const word = WORDS[index]

  return (
    <span
      key={index}
      className="cycle-word whitespace-nowrap"
      style={{ color: hue }}
    >
      {word}
    </span>
  )
}
