import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * useYahyaMode — top-level interaction surface toggle.
 *
 *   "yahya"     — the entire app is the Yahya chat. No sidebar, no
 *                 view router, no app menu. Every interaction with
 *                 the workspace goes through the conversation; Yahya calls
 *                 tools / skills / ui.act on the user's behalf.
 *
 *   "workspace" — the conventional shell: sidebar, breadcrumb, views.
 *                 Yahya is still available as a docked sidebar (Cmd+K
 *                 or the topbar trigger) so users can mix direct UI
 *                 with the assistant.
 *
 * The choice persists per browser via localStorage so a user can
 * default into the mode that fits how they work.
 *
 * Switching modes never destroys workspace state — the navigation
 * store keeps the active app/menu so flipping back to "workspace"
 * resumes where you were.
 */
export type YahyaMode = 'yahya' | 'workspace'

interface YahyaModeState {
  mode: YahyaMode
  setMode: (mode: YahyaMode) => void
  toggle: () => void
}

export const useYahyaMode = create<YahyaModeState>()(
  persist(
    (set, get) => ({
      mode: 'workspace',
      setMode: (mode) => set({ mode }),
      toggle: () => set({ mode: get().mode === 'yahya' ? 'workspace' : 'yahya' }),
    }),
    { name: 'buildlish.yahyaMode' },
  ),
)
