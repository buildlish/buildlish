import React, { useState, useEffect } from 'react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from '@/components/ui/sidebar'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Settings,
  LayoutGrid,
  Cpu,
  ChevronRight,
  Circle,
} from 'lucide-react'

interface MenuItem {
  id: string
  name: string
  code: string
  description?: string
  icon?: string
  path?: string
  type: 'menu' | 'action' | 'separator' | 'group'
  sequence: number
  level: number
  parentId?: string
  isActive: boolean
  isVisible: boolean
  children?: MenuItem[]
  model?: string
  view_type?: string
  view_id?: string
}

interface NavigationProps {
  token: string
  onMenuClick: (path: string, item: MenuItem) => void
  activeMenu?: string
}

const iconMap: Record<string, React.ElementType> = {
  settings: Settings,
  apps: LayoutGrid,
  system: Cpu,
}

function getIcon(iconName?: string) {
  if (!iconName) return Circle
  return iconMap[iconName] || Circle
}

export const Navigation: React.FC<NavigationProps> = ({ token, onMenuClick, activeMenu }) => {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchMenus = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/menus', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (response.ok) {
          const data = await response.json()
          const menus = data.data || []

          // Build menu hierarchy
          const menuMap = new Map<string, MenuItem>()
          const rootMenus: MenuItem[] = []

          // First pass: create all menu items
          menus.forEach((menu: any) => {
            const item: MenuItem = {
              id: menu.id,
              name: menu.name,
              code: menu.code,
              description: menu.description,
              icon: menu.icon,
              path: menu.path || `/${menu.code}`,
              type: menu.type || 'menu',
              sequence: menu.sequence || 0,
              level: menu.level || 0,
              parentId: menu.parentId || menu.parent_id,
              isActive: menu.isActive !== false && menu.is_active !== false,
              isVisible: menu.isVisible !== false && menu.is_visible !== false,
              model: menu.model,
              view_type: menu.view_type,
              view_id: menu.view_id,
              children: []
            }
            menuMap.set(item.id, item)
          })

          // Second pass: build hierarchy
          menuMap.forEach((item) => {
            if (item.parentId) {
              const parent = menuMap.get(item.parentId)
              if (parent) {
                parent.children = parent.children || []
                parent.children.push(item)
                parent.children.sort((a, b) => a.sequence - b.sequence)
              }
            } else {
              rootMenus.push(item)
            }
          })

          rootMenus.sort((a, b) => a.sequence - b.sequence)
          setMenuItems(rootMenus)
        } else {
          setMenuItems(getDefaultMenus())
        }
      } catch (error) {
        console.error('Error fetching menus:', error)
        setMenuItems(getDefaultMenus())
      } finally {
        setLoading(false)
      }
    }

    fetchMenus()
  }, [token])

  if (loading) {
    return (
      <SidebarGroup>
        <SidebarGroupLabel>Menu</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {[1, 2, 3].map((i) => (
              <SidebarMenuItem key={i}>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    )
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Menu</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {menuItems.map((item) => {
            if (!item.isVisible || !item.isActive) return null

            const hasChildren = item.children && item.children.length > 0
            const isActive = activeMenu === item.code || activeMenu === item.path?.substring(1)
            const Icon = getIcon(item.icon)

            if (hasChildren) {
              return (
                <Collapsible key={item.id} asChild defaultOpen={isActive}>
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        tooltip={item.name}
                        isActive={isActive}
                        onClick={() => onMenuClick(item.path || `/${item.code}`, item)}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.name}</span>
                        <ChevronRight className="ms-auto h-4 w-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {item.children?.map((child) => {
                          if (!child.isVisible || !child.isActive) return null
                          const childIsActive = activeMenu === child.code
                          return (
                            <SidebarMenuSubItem key={child.id}>
                              <SidebarMenuSubButton
                                isActive={childIsActive}
                                onClick={() => onMenuClick(child.path || `/${child.code}`, child)}
                              >
                                <span>{child.name}</span>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          )
                        })}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              )
            }

            return (
              <SidebarMenuItem key={item.id}>
                <SidebarMenuButton
                  tooltip={item.name}
                  isActive={isActive}
                  onClick={() => onMenuClick(item.path || `/${item.code}`, item)}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.name}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

function getDefaultMenus(): MenuItem[] {
  return [
    {
      id: 'settings',
      name: 'Settings',
      code: 'settings',
      icon: 'settings',
      path: '/settings',
      type: 'menu',
      sequence: 10,
      level: 0,
      isActive: true,
      isVisible: true,
      children: []
    },
    {
      id: 'apps',
      name: 'Apps',
      code: 'apps',
      icon: 'apps',
      path: '/apps',
      type: 'menu',
      sequence: 20,
      level: 0,
      isActive: true,
      isVisible: true,
      children: []
    },
    {
      id: 'system',
      name: 'System',
      code: 'system',
      icon: 'system',
      path: '/system',
      type: 'menu',
      sequence: 30,
      level: 0,
      isActive: true,
      isVisible: true,
      children: []
    }
  ]
}
