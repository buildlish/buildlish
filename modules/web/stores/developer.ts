import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Developer mode toggle — gates dev-only surfaces like the error
 * debugger, server-side error stream, and any other instrumentation
 * we wouldn't want a non-engineering user to see.
 *
 * Persisted to localStorage so reloads keep the choice. The same key
 * is read non-reactively by `errorCapture.ts` (which runs before the
 * React tree mounts) to decide whether to record errors at all.
 *
 * Default: ON in `import.meta.env.DEV` (i.e. while running `vite`),
 * OFF in production builds. The keyboard shortcut Cmd/Ctrl+Shift+D
 * toggles it at runtime — same shortcut whether you're flipping it
 * on to debug a prod issue or off to demo a clean screen.
 */
const LS_KEY = 'buildlish-developer-mode'
const VITE_DEV = typeof import.meta !== 'undefined' && (import.meta as any).env?.DEV

interface DeveloperState {
  enabled: boolean
  setEnabled: (next: boolean) => void
  toggle: () => void
}

export const useDeveloperStore = create<DeveloperState>()(
  persist(
    (set) => ({
      // Default mirrors Vite dev mode so engineers running `pnpm dev`
      // see the debugger out of the box; deployed users do not.
      enabled: !!VITE_DEV,
      setEnabled: (next: boolean) => set({ enabled: next }),
      toggle: () => set((s) => ({ enabled: !s.enabled })),
    }),
    {
      name: LS_KEY,
      // Persist just the boolean — versioning isn't worth the indirection
      // for a single field.
      partialize: (s) => ({ enabled: s.enabled }),
    },
  ),
)

/**
 * Non-reactive read for hot paths (window error listeners, fetch
 * wrap). Falls back to the Vite-dev default when localStorage is
 * unavailable or the key has never been written.
 */
export function isDeveloperModeEnabled(): boolean {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return !!VITE_DEV
    const parsed = JSON.parse(raw)
    // zustand/persist wraps state under `state`.
    return !!(parsed?.state?.enabled)
  } catch {
    return !!VITE_DEV
  }
}

/**
 * Install Cmd/Ctrl+Shift+D as the global toggle. Idempotent — safe to
 * call from app bootstrap once.
 */
let shortcutInstalled = false
export function installDeveloperShortcut(): void {
  if (shortcutInstalled || typeof window === 'undefined') return
  shortcutInstalled = true
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
      e.preventDefault()
      useDeveloperStore.getState().toggle()
    }
  })
}
