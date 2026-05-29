/**
 * SidebarResizer — a 4-px draggable strip on the right edge of the
 * shadcn `<Sidebar>` that lets the user pull the sidebar wider or
 * narrower. Width is clamped between 240–520px and persisted to
 * localStorage per user so it sticks across reloads.
 *
 * Why this instead of `react-resizable-panels`:
 *   The Sidebar component renders its visible layer with
 *   `position: fixed; left: 0; width: var(--sidebar-width)`. The whole
 *   shell layout (header, content, inset) is sized off that one CSS
 *   variable. A single drag handle that writes the variable is two
 *   orders of magnitude smaller than refactoring the layout into a
 *   ResizablePanelGroup, and gives the same UX.
 *
 * Drop the component inside `<Sidebar>` (after the content column)
 * and it self-positions on the trailing edge.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useCurrentUser } from '@/core/AppContext'

const MIN_WIDTH = 240
const MAX_WIDTH = 520
const STORAGE_PREFIX = 'sidebar.width.'

interface Props {
  /** When false the resizer hides — useful when the sidebar is
   *  collapsed to icon mode and shouldn't be draggable. */
  enabled?: boolean
}

export const SidebarResizer: React.FC<Props> = ({ enabled = true }) => {
  const user = useCurrentUser()
  const storageKey = `${STORAGE_PREFIX}${user?.id || 'anon'}`

  const [dragging, setDragging] = useState(false)
  const startXRef = useRef(0)
  const startWidthRef = useRef(0)

  // Apply persisted width on mount. We read it lazily via getComputedStyle
  // so we don't fight the SidebarProvider's inline-style width on first
  // paint — it sets the default, then we override only if there's an
  // override.
  useEffect(() => {
    if (typeof window === 'undefined') return
    let raw: string | null = null
    try { raw = localStorage.getItem(storageKey) } catch {}
    const stored = raw ? Number(raw) : NaN
    if (Number.isFinite(stored) && stored >= MIN_WIDTH && stored <= MAX_WIDTH) {
      document.documentElement.style.setProperty('--sidebar-width', `${stored}px`)
    }
  }, [storageKey])

  const onPointerMove = useCallback((e: PointerEvent) => {
    // In RTL the drag direction flips — pulling left widens the sidebar.
    const rtl = document.documentElement.dir === 'rtl'
    const delta = (e.clientX - startXRef.current) * (rtl ? -1 : 1)
    const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidthRef.current + delta))
    document.documentElement.style.setProperty('--sidebar-width', `${next}px`)
  }, [])

  const onPointerUp = useCallback(() => {
    setDragging(false)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    // Persist the final width — read off the live CSS variable so we
    // don't have to track it in React state during the drag (cheaper).
    const final = getComputedStyle(document.documentElement).getPropertyValue('--sidebar-width').trim()
    const px = parseInt(final, 10)
    if (Number.isFinite(px) && px >= MIN_WIDTH && px <= MAX_WIDTH) {
      try { localStorage.setItem(storageKey, String(px)) } catch {}
    }
  }, [onPointerMove, storageKey])

  const onPointerDown = (e: React.PointerEvent) => {
    if (!enabled) return
    e.preventDefault()
    startXRef.current = e.clientX
    const current = getComputedStyle(document.documentElement).getPropertyValue('--sidebar-width').trim()
    startWidthRef.current = parseInt(current, 10) || 280
    setDragging(true)
    document.body.style.cursor = 'col-resize'
    // Block text selection on the page while the user drags.
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  const onDoubleClick = () => {
    // Reset to default — 280 px / 17.5rem matches the shadcn default.
    document.documentElement.style.setProperty('--sidebar-width', '280px')
    try { localStorage.removeItem(storageKey) } catch {}
  }

  if (!enabled) return null

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      onKeyDown={(e) => {
        // Keyboard support — arrow keys nudge the sidebar by 16px.
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        const rtl = document.documentElement.dir === 'rtl'
        const dir = (e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1)
        const current = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-width'), 10) || 280
        const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, current + dir * 16))
        document.documentElement.style.setProperty('--sidebar-width', `${next}px`)
        try { localStorage.setItem(storageKey, String(next)) } catch {}
      }}
      className={`group absolute inset-y-0 end-0 w-1 cursor-col-resize z-20 outline-none ${
        dragging ? 'bg-primary/40' : 'hover:bg-primary/30 focus-visible:bg-primary/40'
      } transition-colors`}
      title="Drag to resize · double-click to reset · ←/→ to nudge"
    >
      {/* Wider invisible hit area so users don't have to aim at 4px */}
      <span className="absolute inset-y-0 -start-1.5 -end-1.5" />
    </div>
  )
}
