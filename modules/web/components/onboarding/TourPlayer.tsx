import React, { useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { useToken } from '@/core/AppContext'

/**
 * TourPlayer — listens on the user's socket.io room for two server-side
 * events emitted by onboarding skills and renders a spotlight overlay
 * around the matched DOM element:
 *
 *   ui:highlight    → single-shot spotlight (HighlightUiSkill)
 *   ui:tour_start   → first step of a multi-step UiTour (StartTourSkill)
 *
 * Next + Previous controls advance through tour steps. The overlay is
 * a fixed-position SVG mask with a punched-out hole over the target
 * element + a tooltip card pinned to a placement (top/bottom/left/right).
 *
 * Failure modes handled gracefully:
 *   - Selector misses → fall back to `selectorFallback`, then to
 *     center-of-viewport with a warning toast.
 *   - User on wrong route → if `routeHint` differs from window.location.hash,
 *     show a "Take me there" button instead of the spotlight.
 *   - User resizes / scrolls → recompute the spotlight rect every
 *     animation frame while visible.
 *
 * Mount once at AppShell root (after SidebarProvider) — it's invisible
 * until an event arrives.
 */

interface Step {
  sequence?: number
  title?: string
  body: string
  selector: string
  selectorFallback?: string
  routeHint?: string
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'auto' | 'center'
  confirmLabel?: string
  waitForSelector?: boolean
  runAction?: { kind: 'click' | 'fill' | 'scroll'; value?: string }
}

interface TourSession {
  source: 'highlight' | 'tour'
  tourCode?: string
  tourName?: string
  steps: Step[]
  index: number
  landingUrl?: string
}

const SPOTLIGHT_PADDING = 8

export const TourPlayer: React.FC = () => {
  const token = useToken() || ''
  const [session, setSession] = useState<TourSession | null>(null)
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null)
  const socketRef = useRef<Socket | null>(null)
  const rafRef = useRef<number | null>(null)
  const autoDismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Socket subscription ──────────────────────────────────────────
  useEffect(() => {
    if (!token) return
    if (socketRef.current?.connected) return

    const socket = io('', {
      auth: { token },
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    })
    socketRef.current = socket

    socket.on('ui:highlight', (payload: any) => {
      const step: Step = {
        body: payload.body || '',
        title: payload.title,
        selector: payload.selector,
        selectorFallback: payload.selectorFallback,
        routeHint: payload.routeHint,
        placement: payload.placement || 'auto',
        waitForSelector: true,
      }
      setSession({ source: 'highlight', steps: [step], index: 0 })

      // Single-shot — auto-dismiss after durationMs
      if (autoDismissTimer.current) clearTimeout(autoDismissTimer.current)
      const ms = Number(payload.durationMs) || 6000
      autoDismissTimer.current = setTimeout(() => setSession(null), ms)
    })

    socket.on('ui:tour_start', (payload: any) => {
      // Server pushed only the *current* step inline; lazily fetch the
      // rest from /api/v1/ui_tours when the user clicks Next.
      const first: Step | null = payload.step || null
      if (!first) return
      setSession({
        source: 'tour',
        tourCode: payload.tourCode,
        tourName: payload.tourName,
        landingUrl: payload.landingUrl,
        steps: [first],
        index: 0,
      })
    })

    socket.on('ui:tour_advance', (payload: any) => {
      const next: Step | null = payload.step || null
      if (!next) return
      setSession((prev) => {
        if (!prev) return prev
        return { ...prev, steps: [...prev.steps, next], index: prev.steps.length }
      })
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [token])

  // ── Resolve current step + DOM target ────────────────────────────
  const currentStep = useMemo(() => {
    if (!session) return null
    return session.steps[session.index] || null
  }, [session])

  const routeMismatch = useMemo(() => {
    if (!currentStep?.routeHint) return false
    return window.location.hash !== currentStep.routeHint
  }, [currentStep])

  useEffect(() => {
    if (!currentStep || routeMismatch) {
      setTargetRect(null)
      return
    }
    if (currentStep.placement === 'center') {
      // Center-of-viewport spotlight (welcome cards, page-level callouts)
      setTargetRect(null)
      return
    }

    let cancelled = false
    let attempts = 0
    const maxAttempts = currentStep.waitForSelector === false ? 1 : 40 // ~2s

    const resolve = (): Element | null => {
      let el = document.querySelector(currentStep.selector)
      if (!el && currentStep.selectorFallback) {
        el = document.querySelector(currentStep.selectorFallback)
      }
      return el
    }

    const tick = () => {
      if (cancelled) return
      const el = resolve()
      if (el) {
        const rect = el.getBoundingClientRect()
        setTargetRect(rect)
        scheduleRectUpdate(el)
        return
      }
      attempts++
      if (attempts < maxAttempts) {
        setTimeout(tick, 50)
      } else {
        setTargetRect(null)
      }
    }
    tick()

    function scheduleRectUpdate(el: Element) {
      const update = () => {
        if (cancelled) return
        const r = el.getBoundingClientRect()
        setTargetRect((prev) => {
          if (!prev) return r
          if (
            prev.x === r.x && prev.y === r.y &&
            prev.width === r.width && prev.height === r.height
          ) return prev
          return r
        })
        rafRef.current = requestAnimationFrame(update)
      }
      rafRef.current = requestAnimationFrame(update)
    }

    return () => {
      cancelled = true
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [currentStep, routeMismatch])

  // ── Controls ─────────────────────────────────────────────────────
  const dismiss = () => {
    setSession(null)
    if (autoDismissTimer.current) clearTimeout(autoDismissTimer.current)
  }

  const next = async () => {
    if (!session || session.source !== 'tour' || !session.tourCode) {
      dismiss()
      return
    }
    const nextIdx = session.index + 1
    if (nextIdx < session.steps.length) {
      setSession({ ...session, index: nextIdx })
      return
    }
    // Need to fetch the next step from the tour resource
    try {
      const res = await fetch(
        `/api/v1/ui_tours?domain=${encodeURIComponent(JSON.stringify([['code', '=', session.tourCode]]))}&limit=1`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      const json = await res.json()
      const tour = (json?.data || [])[0]
      const allSteps: Step[] = Array.isArray(tour?.steps) ? tour.steps : []
      if (nextIdx >= allSteps.length) {
        dismiss()
        return
      }
      setSession({ ...session, steps: allSteps, index: nextIdx })
    } catch {
      dismiss()
    }
  }

  const prev = () => {
    if (!session || session.index === 0) return
    setSession({ ...session, index: session.index - 1 })
  }

  const goToRouteHint = () => {
    if (currentStep?.routeHint) window.location.hash = currentStep.routeHint
  }

  // ── Render ───────────────────────────────────────────────────────
  if (!currentStep) return null

  const isTour = session?.source === 'tour'
  const isCenter = currentStep.placement === 'center' || (!targetRect && !routeMismatch)

  const card = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Onboarding hint"
      className="pointer-events-auto fixed z-[10000] max-w-sm rounded-xl border bg-popover text-popover-foreground shadow-2xl backdrop-blur"
      style={tooltipPosition(targetRect, currentStep.placement)}
    >
      <div className="flex items-start gap-3 p-4">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-semibold">
          {isTour && session?.steps && session.steps.length > 1
            ? `${session.index + 1}/${session.steps.length}+`
            : '✦'}
        </div>
        <div className="min-w-0 flex-1">
          {currentStep.title && (
            <div className="text-sm font-semibold leading-snug">{currentStep.title}</div>
          )}
          <div className="mt-1 text-sm leading-relaxed text-foreground/80">
            {routeMismatch
              ? `This step lives on a different screen.`
              : currentStep.body}
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            {routeMismatch && currentStep.routeHint && (
              <button
                onClick={goToRouteHint}
                className="rounded-md bg-primary text-primary-foreground text-xs px-3 py-1.5 hover:opacity-90"
              >
                Take me there
              </button>
            )}
            {!routeMismatch && isTour && session && session.index > 0 && (
              <button
                onClick={prev}
                className="rounded-md border text-xs px-3 py-1.5 hover:bg-accent"
              >
                Back
              </button>
            )}
            <button
              onClick={dismiss}
              className="rounded-md border text-xs px-3 py-1.5 hover:bg-accent"
            >
              {isTour ? 'Skip tour' : 'Got it'}
            </button>
            {!routeMismatch && isTour && (
              <button
                onClick={next}
                className="rounded-md bg-primary text-primary-foreground text-xs px-3 py-1.5 hover:opacity-90"
              >
                {currentStep.confirmLabel || 'Next'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )

  // Mask (SVG) — full-screen translucent black with a hole punched out
  // over the target rect. Pointer-events: none on the mask so clicks
  // pass through to the highlighted control.
  const mask = (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999]"
      width="100%"
      height="100%"
    >
      <defs>
        <mask id="tour-spotlight-mask">
          <rect width="100%" height="100%" fill="white" />
          {targetRect && (
            <rect
              x={Math.max(0, targetRect.x - SPOTLIGHT_PADDING)}
              y={Math.max(0, targetRect.y - SPOTLIGHT_PADDING)}
              width={targetRect.width + SPOTLIGHT_PADDING * 2}
              height={targetRect.height + SPOTLIGHT_PADDING * 2}
              rx="8"
              fill="black"
            />
          )}
        </mask>
      </defs>
      <rect
        width="100%"
        height="100%"
        fill="rgba(0,0,0,0.55)"
        mask="url(#tour-spotlight-mask)"
      />
      {targetRect && (
        <rect
          x={Math.max(0, targetRect.x - SPOTLIGHT_PADDING)}
          y={Math.max(0, targetRect.y - SPOTLIGHT_PADDING)}
          width={targetRect.width + SPOTLIGHT_PADDING * 2}
          height={targetRect.height + SPOTLIGHT_PADDING * 2}
          rx="8"
          fill="none"
          stroke="rgba(99, 102, 241, 0.9)"
          strokeWidth="2"
          className="animate-pulse"
        />
      )}
    </svg>
  )

  return (
    <>
      {!isCenter && !routeMismatch && mask}
      {/* Center-mode cards float without a spotlight (used for welcome/landing). */}
      {isCenter && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[9999] bg-black/30"
        />
      )}
      {card}
    </>
  )
}

/**
 * Compute a tooltip position relative to the target rect. Falls back
 * to centred when there is no rect (welcome cards / missing targets).
 */
function tooltipPosition(
  rect: DOMRect | null,
  placement?: Step['placement'],
): React.CSSProperties {
  if (!rect) {
    return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
  }
  const margin = 14
  switch (placement) {
    case 'top':
      return {
        top: Math.max(margin, rect.top - margin - 4),
        left: rect.left + rect.width / 2,
        transform: 'translate(-50%, -100%)',
      }
    case 'bottom':
      return {
        top: rect.bottom + margin,
        left: rect.left + rect.width / 2,
        transform: 'translateX(-50%)',
      }
    case 'left':
      return {
        top: rect.top + rect.height / 2,
        left: Math.max(margin, rect.left - margin),
        transform: 'translate(-100%, -50%)',
      }
    case 'right':
      return {
        top: rect.top + rect.height / 2,
        left: rect.right + margin,
        transform: 'translateY(-50%)',
      }
    case 'auto':
    default: {
      // Prefer bottom; flip up if no room
      const room = window.innerHeight - rect.bottom
      if (room < 220) {
        return {
          top: Math.max(margin, rect.top - margin - 4),
          left: rect.left + rect.width / 2,
          transform: 'translate(-50%, -100%)',
        }
      }
      return {
        top: rect.bottom + margin,
        left: rect.left + rect.width / 2,
        transform: 'translateX(-50%)',
      }
    }
  }
}
