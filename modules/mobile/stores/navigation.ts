import { create } from 'zustand'
import { apiFetch } from '../lib/api'

export interface AppItem {
  id: string
  name: string
  code: string
  icon?: string
  color?: string
  description?: string
  sequence: number
  module?: string
  status?: string
}

export interface MenuItem {
  id: string
  name: string
  code: string
  icon?: string
  type: string
  sequence: number
  appId?: string
  parentId?: string
  model?: string
  viewType?: string
  viewId?: string
  isActive: boolean
  isVisible: boolean
  children?: MenuItem[]
  metadata?: Record<string, any>
}

interface NavigationState {
  apps: AppItem[]
  menus: MenuItem[]
  loading: boolean

  fetchAppsAndMenus: () => Promise<void>
  getMenusForApp: (appCode: string) => MenuItem[]
  getDefaultModelForApp: (appCode: string) => { model: string; viewType: string } | null
}

function buildMenuTree(flatMenus: MenuItem[]): MenuItem[] {
  const map = new Map<string, MenuItem>()
  const roots: MenuItem[] = []

  flatMenus.forEach((m) => {
    map.set(m.id, { ...m, children: [] })
  })

  map.forEach((item) => {
    if (item.parentId) {
      const parent = map.get(item.parentId)
      if (parent) {
        parent.children = parent.children || []
        parent.children.push(item)
      }
    } else {
      roots.push(item)
    }
  })

  // Sort children by sequence
  const sortChildren = (items: MenuItem[]) => {
    items.sort((a, b) => a.sequence - b.sequence)
    items.forEach((i) => {
      if (i.children?.length) sortChildren(i.children)
    })
  }
  sortChildren(roots)
  return roots
}

function findFirstLeafMenu(items: MenuItem[]): MenuItem | null {
  for (const item of items) {
    if (!item.isVisible || !item.isActive) continue
    if (item.type === 'group' || (item.children && item.children.length > 0)) {
      const children = (item.children || []).slice().sort((a, b) => a.sequence - b.sequence)
      const leaf = findFirstLeafMenu(children)
      if (leaf) return leaf
    } else if (item.model) {
      return item
    }
  }
  return null
}

export const useNavigationStore = create<NavigationState>((set, get) => ({
  apps: [],
  menus: [],
  loading: false,

  fetchAppsAndMenus: async () => {
    set({ loading: true })
    try {
      const [appsResult, menusResult] = await Promise.all([
        apiFetch('/api/data/apps?limit=100'),
        apiFetch('/api/menus?limit=500'),
      ])

      const apps: AppItem[] = (appsResult.data || [])
        .map((a: any) => ({
          id: a.id,
          name: a.name,
          code: a.code,
          icon: a.icon,
          color: a.color,
          description: a.description,
          sequence: a.sequence ?? 10,
          module: a.module,
          status: a.status,
        }))
        .filter((a: AppItem) => a.status !== 'inactive')
        .sort((a: AppItem, b: AppItem) => a.sequence - b.sequence)

      const menus: MenuItem[] = (menusResult.data || []).map((m: any) => ({
        id: m.id,
        name: m.name,
        code: m.code,
        icon: m.icon,
        type: m.type || 'menu',
        sequence: m.sequence ?? 10,
        appId: m.appId || m.app_id,
        parentId: m.parentId || m.parent_id,
        model: m.model,
        viewType: m.viewType || m.view_type || 'list',
        viewId: m.viewId || m.view_id,
        isActive: m.isActive ?? m.is_active ?? true,
        isVisible: m.isVisible ?? m.is_visible ?? true,
        metadata: m.metadata,
      }))

      set({ apps, menus, loading: false })
    } catch (err) {
      console.error('Failed to fetch navigation data:', err)
      set({ loading: false })
    }
  },

  getMenusForApp: (appCode: string) => {
    const { apps, menus } = get()
    const app = apps.find((a) => a.code === appCode)
    if (!app) return []
    const appMenus = menus.filter((m) => m.appId === app.id)
    return buildMenuTree(appMenus)
  },

  getDefaultModelForApp: (appCode: string) => {
    const tree = get().getMenusForApp(appCode)
    const leaf = findFirstLeafMenu(tree)
    if (leaf?.model) {
      return { model: leaf.model, viewType: leaf.viewType || 'list' }
    }
    return null
  },
}))
