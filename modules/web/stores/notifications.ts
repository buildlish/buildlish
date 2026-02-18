import { create } from 'zustand'
import { io, Socket } from 'socket.io-client'

interface NotificationItem {
  id: string
  title: string
  body?: string
  type: 'info' | 'success' | 'warning' | 'error' | 'system'
  model?: string
  record_id?: string
  is_read: boolean
  read_at?: string
  created_at: string
}

interface NotificationState {
  notifications: NotificationItem[]
  unreadCount: number
  panelOpen: boolean
  socket: Socket | null
  loading: boolean

  connect: (token: string) => void
  disconnect: () => void
  fetchNotifications: (token: string) => Promise<void>
  fetchUnreadCount: (token: string) => Promise<void>
  markRead: (id: string, token: string) => Promise<void>
  markAllRead: (token: string) => Promise<void>
  setPanelOpen: (open: boolean) => void
  togglePanel: () => void
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  panelOpen: false,
  socket: null,
  loading: false,

  connect: (token: string) => {
    const existing = get().socket
    if (existing?.connected) return

    const socket = io('http://localhost:3000', {
      auth: { token },
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    })

    socket.on('notification:new', (notification: NotificationItem) => {
      set((s) => ({
        notifications: [notification, ...s.notifications],
        unreadCount: s.unreadCount + 1,
      }))
    })

    socket.on('notification:read', ({ id }: { id: string }) => {
      set((s) => ({
        notifications: s.notifications.map((n) =>
          n.id === id ? { ...n, is_read: true, read_at: new Date().toISOString() } : n
        ),
        unreadCount: Math.max(0, s.unreadCount - 1),
      }))
    })

    socket.on('notification:all_read', () => {
      set((s) => ({
        notifications: s.notifications.map((n) => ({
          ...n,
          is_read: true,
          read_at: new Date().toISOString(),
        })),
        unreadCount: 0,
      }))
    })

    set({ socket })
  },

  disconnect: () => {
    get().socket?.disconnect()
    set({ socket: null })
  },

  fetchNotifications: async (token: string) => {
    set({ loading: true })
    try {
      const res = await fetch('http://localhost:3000/api/notifications/me?limit=30', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        set({ notifications: data.data || [], loading: false })
      } else {
        set({ loading: false })
      }
    } catch {
      set({ loading: false })
    }
  },

  fetchUnreadCount: async (token: string) => {
    try {
      const res = await fetch('http://localhost:3000/api/notifications/me/count', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        set({ unreadCount: data.count || 0 })
      }
    } catch {}
  },

  markRead: async (id: string, token: string) => {
    // Optimistic update
    set((s) => ({
      notifications: s.notifications.map((n) =>
        n.id === id ? { ...n, is_read: true } : n
      ),
      unreadCount: Math.max(0, s.unreadCount - 1),
    }))
    try {
      await fetch(`http://localhost:3000/api/notifications/${id}/read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
    } catch {}
  },

  markAllRead: async (token: string) => {
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, is_read: true })),
      unreadCount: 0,
    }))
    try {
      await fetch('http://localhost:3000/api/notifications/read-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
    } catch {}
  },

  setPanelOpen: (open) => set({ panelOpen: open }),
  togglePanel: () => set((s) => ({ panelOpen: !s.panelOpen })),
}))
