import { create } from 'zustand'

interface SidebarState {
  isOpen: boolean
  activeAppCode: string | null
  open: () => void
  close: () => void
  toggle: () => void
  setActiveApp: (code: string | null) => void
}

export const useSidebarStore = create<SidebarState>((set) => ({
  isOpen: false,
  activeAppCode: null,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),
  setActiveApp: (code) => set({ activeAppCode: code }),
}))
