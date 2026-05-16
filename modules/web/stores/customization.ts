/**
 * Customization store — single source of truth for all user-defined UI
 * customizations (manifests). Handles:
 *
 *   • Fetching manifests from the backend on app boot
 *   • Local edits with optimistic UI
 *   • Save (POST) and delete (DELETE) sync with backend
 *   • Hot-applying changes through CustomizationLoader
 *   • Persisted draft for unsaved edits (survives page reload)
 *
 * Backend API (already conventional for Buildlish):
 *   GET    /api/v1/customization_manifests        — list active manifests
 *   POST   /api/v1/customization_manifests        — create
 *   PUT    /api/v1/customization_manifests/:id    — update
 *   DELETE /api/v1/customization_manifests/:id    — delete
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  applyManifest,
  applyManifests,
  revertManifest,
  type CustomizationManifest,
  type CustomizationOp,
} from '@/core/customization'

// ─── Types ──────────────────────────────────────────────────

export type ManifestScope = 'tenant' | 'company' | 'role' | 'user' | 'module'

interface CustomizationState {
  /** All loaded manifests (from API + local drafts) */
  manifests: CustomizationManifest[]
  /** Draft manifest currently being edited */
  draft: CustomizationManifest | null
  /** Currently selected component key (for the panel sidebar) */
  selectedKey: string | null
  /** Currently selected scope (model) */
  selectedScope: string | null
  /** Panel open state */
  panelOpen: boolean
  /** Whether the customization system has been hydrated from API */
  loaded: boolean
  /** Sync state */
  syncing: boolean
  /** Error from last sync, if any */
  syncError: string | null

  // ─── Actions ─────
  load: (token: string) => Promise<void>
  setPanelOpen: (open: boolean) => void
  togglePanel: () => void
  setSelected: (key: string | null, scope?: string | null) => void

  startDraft: (template?: Partial<CustomizationManifest>) => void
  cancelDraft: () => void
  updateDraft: (patch: Partial<CustomizationManifest>) => void
  addDraftOp: (op: CustomizationOp) => void
  updateDraftOp: (index: number, op: CustomizationOp) => void
  removeDraftOp: (index: number) => void
  reorderDraftOps: (from: number, to: number) => void

  saveDraft: (token: string) => Promise<CustomizationManifest>
  deleteManifest: (token: string, id: string) => Promise<void>
  toggleManifest: (token: string, id: string) => Promise<void>

  /** Re-apply every active manifest (e.g., after a hot-swap) */
  reapplyAll: () => void
}

// ─── Helpers ────────────────────────────────────────────────

function emptyManifest(scope: ManifestScope = 'user'): CustomizationManifest {
  return {
    id: `draft-${Date.now()}`,
    name: 'Untitled customization',
    version: 1,
    appliesTo: {},
    priority: scope === 'user' ? 1000 : scope === 'role' ? 500 : scope === 'company' ? 300 : scope === 'tenant' ? 100 : 50,
    active: true,
    operations: [],
  }
}

const API_BASE = '/api/v1/customization_manifests'

async function apiFetch(path: string, token: string, init?: RequestInit) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`API ${res.status}: ${text || res.statusText}`)
  }
  return res.status === 204 ? null : res.json()
}

// ─── Store ──────────────────────────────────────────────────

export const useCustomizationStore = create<CustomizationState>()(
  persist(
    (set, get) => ({
      manifests: [],
      draft: null,
      selectedKey: null,
      selectedScope: null,
      panelOpen: false,
      loaded: false,
      syncing: false,
      syncError: null,

      // ── Lifecycle ─────────────────────────────────────────
      load: async (token) => {
        set({ syncing: true, syncError: null })
        try {
          const payload = await apiFetch('', token)
          // Backend may return either an array or { data: [...] }
          const manifests: CustomizationManifest[] = Array.isArray(payload)
            ? payload
            : payload?.data || []
          applyManifests(manifests)
          set({ manifests, loaded: true, syncing: false })
        } catch (err: any) {
          // If the endpoint doesn't exist yet, fail silently — the system
          // still works, just with no persisted customizations.
          console.warn('[customization] load failed:', err.message)
          set({ loaded: true, syncing: false, syncError: err.message })
        }
      },

      reapplyAll: () => {
        const { manifests } = get()
        for (const m of manifests) revertManifest(m.id)
        applyManifests(manifests)
      },

      // ── Panel state ───────────────────────────────────────
      setPanelOpen: (open) => set({ panelOpen: open }),
      togglePanel: () => set((s) => ({ panelOpen: !s.panelOpen })),
      setSelected: (key, scope = null) => set({ selectedKey: key, selectedScope: scope }),

      // ── Draft ────────────────────────────────────────────
      startDraft: (template) => {
        const draft: CustomizationManifest = template?.id
          ? // Editing an existing manifest — clone it to draft
            { ...(get().manifests.find((m) => m.id === template.id) || emptyManifest()), ...template }
          : { ...emptyManifest(), ...(template || {}) }
        set({ draft })
      },
      cancelDraft: () => set({ draft: null }),
      updateDraft: (patch) => {
        const { draft } = get()
        if (!draft) return
        set({ draft: { ...draft, ...patch } })
      },
      addDraftOp: (op) => {
        const { draft } = get()
        if (!draft) return
        set({ draft: { ...draft, operations: [...draft.operations, op] } })
      },
      updateDraftOp: (index, op) => {
        const { draft } = get()
        if (!draft) return
        const next = [...draft.operations]
        next[index] = op
        set({ draft: { ...draft, operations: next } })
      },
      removeDraftOp: (index) => {
        const { draft } = get()
        if (!draft) return
        const next = draft.operations.filter((_, i) => i !== index)
        set({ draft: { ...draft, operations: next } })
      },
      reorderDraftOps: (from, to) => {
        const { draft } = get()
        if (!draft) return
        const next = [...draft.operations]
        const [moved] = next.splice(from, 1)
        if (!moved) return
        next.splice(to, 0, moved)
        set({ draft: { ...draft, operations: next } })
      },

      // ── Persistence ──────────────────────────────────────
      saveDraft: async (token) => {
        const { draft, manifests } = get()
        if (!draft) throw new Error('No draft to save')

        set({ syncing: true, syncError: null })
        try {
          const isNew = draft.id.startsWith('draft-')
          const payload = {
            ...draft,
            updatedAt: new Date().toISOString(),
            ...(isNew ? { createdAt: new Date().toISOString() } : {}),
          }

          let saved: CustomizationManifest
          try {
            saved = isNew
              ? await apiFetch('', token, { method: 'POST', body: JSON.stringify(payload) })
              : await apiFetch(`/${draft.id}`, token, { method: 'PUT', body: JSON.stringify(payload) })
          } catch (err: any) {
            // Backend not available — keep local copy only
            console.warn('[customization] save failed, keeping local:', err.message)
            saved = { ...payload, id: isNew ? `local-${Date.now()}` : draft.id }
          }

          // Apply to live registry immediately
          if (!isNew) revertManifest(draft.id)
          applyManifest(saved)

          // Update manifests array
          const next = isNew
            ? [...manifests, saved]
            : manifests.map((m) => (m.id === draft.id ? saved : m))

          set({ manifests: next, draft: null, syncing: false })
          return saved
        } catch (err: any) {
          set({ syncing: false, syncError: err.message })
          throw err
        }
      },

      deleteManifest: async (token, id) => {
        set({ syncing: true, syncError: null })
        try {
          if (!id.startsWith('local-') && !id.startsWith('draft-')) {
            try {
              await apiFetch(`/${id}`, token, { method: 'DELETE' })
            } catch (err: any) {
              console.warn('[customization] delete failed:', err.message)
            }
          }
          revertManifest(id)
          set({
            manifests: get().manifests.filter((m) => m.id !== id),
            syncing: false,
          })
        } catch (err: any) {
          set({ syncing: false, syncError: err.message })
          throw err
        }
      },

      toggleManifest: async (token, id) => {
        const { manifests } = get()
        const target = manifests.find((m) => m.id === id)
        if (!target) return

        const updated: CustomizationManifest = { ...target, active: !target.active }
        try {
          if (!id.startsWith('local-') && !id.startsWith('draft-')) {
            await apiFetch(`/${id}`, token, { method: 'PUT', body: JSON.stringify(updated) })
          }
        } catch (err: any) {
          console.warn('[customization] toggle save failed:', err.message)
        }
        if (updated.active) applyManifest(updated)
        else revertManifest(updated.id)
        set({ manifests: manifests.map((m) => (m.id === id ? updated : m)) })
      },
    }),
    {
      name: 'buildlish-customization-drafts',
      // Only persist the draft and panel state — manifests come from API
      partialize: (state) => ({
        draft: state.draft,
        panelOpen: state.panelOpen,
        selectedKey: state.selectedKey,
        selectedScope: state.selectedScope,
      }),
    },
  ),
)
