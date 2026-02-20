import { create } from 'zustand'

export interface AppItem {
  id: string
  name: string
  code: string
  description?: string
  icon?: string
  color?: string
  category?: string
  module: string
  sequence: number
  status: string
}

export interface MenuItem {
  id: string
  name: string
  code: string
  description?: string
  icon?: string
  path?: string
  type: string
  sequence: number
  level: number
  parentId?: string
  appId?: string
  isActive: boolean
  isVisible: boolean
  children?: MenuItem[]
  model?: string
  view_type?: string
  view_id?: string
  metadata?: Record<string, any>
}

interface NavigationState {
  apps: AppItem[]
  menuItems: MenuItem[]
  activeAppCode: string | null
  activeMenuCode: string | null
  viewType: string
  recordId: string | undefined
  recordName: string | undefined

  setApps: (apps: AppItem[]) => void
  setMenuItems: (items: MenuItem[]) => void
  setRecordName: (name: string | undefined) => void
  navigateToApp: (code: string) => void
  navigateToHome: () => void
  navigateToMenu: (code: string) => void
  navigateToForm: (recordId?: string) => void
  navigateToList: () => void
  reset: () => void
  getActiveApp: () => AppItem | null
  getActiveMenuItem: () => MenuItem | null
  getAppMenus: () => MenuItem[]
  initFromHash: () => void
}

function parseHash(hash: string): { appCode: string | null; menuCode: string | null; viewType: string; recordId?: string } {
  const path = hash.replace(/^#\/?/, '')
  if (!path) return { appCode: null, menuCode: null, viewType: 'list' }

  const parts = path.split('/')
  // Format: #/appCode or #/appCode/menuCode or #/appCode/menuCode/recordId
  const appCode = parts[0] || null

  if (!parts[1]) return { appCode, menuCode: null, viewType: 'list' }

  const menuCode = parts[1]

  if (parts[2] === 'new') {
    return { appCode, menuCode, viewType: 'form', recordId: undefined }
  }
  if (parts[2]) {
    return { appCode, menuCode, viewType: 'form', recordId: parts[2] }
  }
  return { appCode, menuCode, viewType: 'list' }
}

function updateHash(appCode: string | null, menuCode: string | null, viewType: string, recordId?: string) {
  if (!appCode) {
    history.pushState(null, '', window.location.pathname)
    return
  }
  let hash = `#/${appCode}`
  if (menuCode) {
    hash += `/${menuCode}`
    if (viewType === 'form') {
      hash += recordId ? `/${recordId}` : '/new'
    }
  }
  history.pushState(null, '', hash)
}

function findMenuItem(items: MenuItem[], code: string): MenuItem | null {
  for (const item of items) {
    if (item.code === code) return item
    if (item.children) {
      const found = findMenuItem(item.children, code)
      if (found) return found
    }
  }
  return null
}

export const useNavigationStore = create<NavigationState>((set, get) => ({
  apps: [],
  menuItems: [],
  activeAppCode: null,
  activeMenuCode: null,
  viewType: 'list',
  recordId: undefined,
  recordName: undefined,

  setApps: (apps) => set({ apps }),
  setMenuItems: (items) => set({ menuItems: items }),
  setRecordName: (name) => set({ recordName: name }),

  navigateToApp: (code) => {
    set({ activeAppCode: code, activeMenuCode: null, viewType: 'list', recordId: undefined, recordName: undefined })
    updateHash(code, null, 'list')
  },

  navigateToHome: () => {
    set({ activeAppCode: null, activeMenuCode: null, viewType: 'list', recordId: undefined, recordName: undefined })
    history.pushState(null, '', window.location.pathname)
  },

  navigateToMenu: (code) => {
    const { activeAppCode } = get()
    set({ activeMenuCode: code, viewType: 'list', recordId: undefined, recordName: undefined })
    updateHash(activeAppCode, code, 'list')
  },

  navigateToForm: (recordId) => {
    const { activeAppCode, activeMenuCode } = get()
    set({ viewType: 'form', recordId, recordName: undefined })
    updateHash(activeAppCode, activeMenuCode, 'form', recordId)
  },

  navigateToList: () => {
    const { activeAppCode, activeMenuCode } = get()
    set({ viewType: 'list', recordId: undefined, recordName: undefined })
    updateHash(activeAppCode, activeMenuCode, 'list')
  },

  reset: () => {
    set({ activeAppCode: null, activeMenuCode: null, viewType: 'list', recordId: undefined, recordName: undefined })
    history.replaceState(null, '', window.location.pathname)
  },

  getActiveApp: () => {
    const { apps, activeAppCode } = get()
    if (!activeAppCode) return null
    return apps.find((a) => a.code === activeAppCode) || null
  },

  getActiveMenuItem: () => {
    const { menuItems, activeMenuCode } = get()
    if (!activeMenuCode) return null
    return findMenuItem(menuItems, activeMenuCode)
  },

  getAppMenus: () => {
    const { menuItems, activeAppCode, apps } = get()
    if (!activeAppCode) return []
    const app = apps.find((a) => a.code === activeAppCode)
    if (!app) return []
    return menuItems.filter((m) => m.appId === app.id)
  },

  initFromHash: () => {
    const { appCode, menuCode, viewType, recordId } = parseHash(window.location.hash)
    set({ activeAppCode: appCode, activeMenuCode: menuCode, viewType, recordId })
  },
}))

// Browser back/forward support
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const { appCode, menuCode, viewType, recordId } = parseHash(window.location.hash)
    useNavigationStore.setState({ activeAppCode: appCode, activeMenuCode: menuCode, viewType, recordId })
  })
}
