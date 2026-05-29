'use client'

/**
 * useAiCursor — global store for the on-screen AI cursor + spotlight.
 *
 * Drives the overlay that visualises Yahya performing UI actions: a
 * floating cursor glides to a target element, the element gets a glow
 * ring, and (for `type` actions) characters appear in the target input
 * one at a time so the user *sees* the agent acting on their workspace.
 *
 * Action API is intentionally tiny and DOM-selector based:
 *
 *   AiCursor.highlight('[data-field="name"]')
 *   AiCursor.type('[data-field="name"]', 'John Doe')
 *   AiCursor.click('[data-action="save"]')
 *   AiCursor.clear()
 *
 * Targets are CSS selectors. The overlay resolves them at action time
 * and falls back gracefully if the element is gone (action becomes a
 * no-op rather than crashing the page).
 *
 * Concurrency: actions queue. Each one runs to completion before the
 * next starts so the user always sees a coherent sequence.
 */
import { create } from 'zustand'

export type CursorAction =
  | { kind: 'highlight'; selector: string; durationMs?: number; label?: string }
  | { kind: 'type'; selector: string; text: string; perCharMs?: number; label?: string }
  | { kind: 'click'; selector: string; label?: string }
  | { kind: 'clear' }

interface AiCursorState {
  /** Action currently being performed. Null when idle. */
  current: CursorAction | null
  /** Optional FIFO of pending actions. */
  queue: CursorAction[]
  /** Last target rect — overlay reads this to position the cursor. */
  targetRect: DOMRect | null
  /** True while the overlay is rendering — used by AppShell to mount it. */
  visible: boolean
  /** Caption text shown next to the cursor ("Filling name…"). */
  caption: string | null

  enqueue: (action: CursorAction) => void
  _setCurrent: (action: CursorAction | null) => void
  _setTargetRect: (rect: DOMRect | null) => void
  _setCaption: (text: string | null) => void
}

export const useAiCursor = create<AiCursorState>((set, get) => ({
  current: null,
  queue: [],
  targetRect: null,
  visible: false,
  caption: null,

  enqueue: (action) => {
    if (action.kind === 'clear') {
      set({ current: null, queue: [], targetRect: null, visible: false, caption: null })
      return
    }
    if (get().current) {
      set((s) => ({ queue: [...s.queue, action] }))
    } else {
      set({ current: action, visible: true })
    }
  },

  _setCurrent: (action) => {
    if (!action) {
      // Pull the next queued action if there is one.
      const queue = get().queue
      if (queue.length > 0) {
        const [next, ...rest] = queue
        set({ current: next!, queue: rest, visible: true })
      } else {
        set({ current: null, visible: false, targetRect: null, caption: null })
      }
    } else {
      set({ current: action })
    }
  },
  _setTargetRect: (rect) => set({ targetRect: rect }),
  _setCaption: (text) => set({ caption: text }),
}))

// ── Public window-level API ────────────────────────────────────────
//
// The overlay is a UI concern; tools and routes that want to drive it
// reach for `window.aiCursor`. Wired by AiCursorOverlay on mount so
// SSR / first-paint never touches window.

declare global {
  interface Window {
    aiCursor?: {
      highlight: (selector: string, opts?: { durationMs?: number; label?: string }) => void
      type: (selector: string, text: string, opts?: { perCharMs?: number; label?: string }) => void
      click: (selector: string, opts?: { label?: string }) => void
      clear: () => void
    }
  }
}

export function installWindowApi(): void {
  if (typeof window === 'undefined') return
  if (window.aiCursor) return
  window.aiCursor = {
    highlight: (selector, opts) => useAiCursor.getState().enqueue({ kind: 'highlight', selector, ...opts }),
    type: (selector, text, opts) => useAiCursor.getState().enqueue({ kind: 'type', selector, text, ...opts }),
    click: (selector, opts) => useAiCursor.getState().enqueue({ kind: 'click', selector, ...opts }),
    clear: () => useAiCursor.getState().enqueue({ kind: 'clear' }),
  }
}
