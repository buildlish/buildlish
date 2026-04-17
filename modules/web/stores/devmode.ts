import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type PanelPosition = 'bottom' | 'right' | 'float'

interface DevModeState {
  enabled: boolean
  panelOpen: boolean
  position: PanelPosition
  height: number
  width: number
  floatX: number
  floatY: number
  toggle: () => void
  setPanelOpen: (open: boolean) => void
  setPosition: (pos: PanelPosition) => void
  setHeight: (h: number) => void
  setWidth: (w: number) => void
  setFloatPos: (x: number, y: number) => void
}

export const useDevModeStore = create<DevModeState>()(
  persist(
    (set, get) => ({
      enabled: false,
      panelOpen: false,
      position: 'bottom' as PanelPosition,
      height: 340,
      width: 420,
      floatX: 100,
      floatY: 100,
      toggle: () => {
        const next = !get().enabled
        set({ enabled: next, panelOpen: next ? get().panelOpen : false })
      },
      setPanelOpen: (open) => set({ panelOpen: open }),
      setPosition: (pos) => set({ position: pos }),
      setHeight: (h) => set({ height: Math.max(160, Math.min(h, 700)) }),
      setWidth: (w) => set({ width: Math.max(320, Math.min(w, 800)) }),
      setFloatPos: (x, y) => set({ floatX: x, floatY: y }),
    }),
    { name: 'buildlish-devmode' }
  )
)
