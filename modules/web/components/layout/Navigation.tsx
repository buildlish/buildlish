import React, { useState, useEffect } from 'react'
import { useNavigationStore, type MenuItem } from '@/stores/navigation'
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
import { ChevronRight, Circle } from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface NavigationProps {
  token: string
}

function getIcon(iconName?: string): React.ElementType {
  if (!iconName) return Circle
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || Circle
}

export const Navigation: React.FC<NavigationProps> = ({ token }) => {
  const { t } = useTranslation()
  const [allMenus, setAllMenus] = useState<MenuItem[]>([])
  const [loading, setLoading] = useState(true)
  const setNavMenuItems = useNavigationStore((s) => s.setMenuItems)
  const activeMenuCode = useNavigationStore((s) => s.activeMenuCode)
  const navigateToMenu = useNavigationStore((s) => s.navigateToMenu)
  const activeAppCode = useNavigationStore((s) => s.activeAppCode)
  const apps = useNavigationStore((s) => s.apps)

  useEffect(() => {
    const fetchMenus = async () => {
      try {
        const response = await fetch('/api/menus?limit=100', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (response.ok) {
          const data = await response.json()
          const menus = data.data || []

          // Build flat menu items with all data
          const menuMap = new Map<string, MenuItem>()
          const rootMenus: MenuItem[] = []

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
              appId: menu.appId || menu.app_id,
              isActive: menu.isActive !== false && menu.is_active !== false,
              isVisible: menu.isVisible !== false && menu.is_visible !== false,
              model: menu.model,
              view_type: menu.view_type,
              view_id: menu.view_id,
              metadata: menu.metadata,
              children: []
            }
            menuMap.set(item.id, item)
          })

          // Build hierarchy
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
          setAllMenus(rootMenus)
          setNavMenuItems(rootMenus)
        }
      } catch (error) {
        console.error('Error fetching menus:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchMenus()
  }, [token])

  // Filter menus by active app — only show menus belonging to the selected app
  const getFilteredMenus = (): MenuItem[] => {
    if (!activeAppCode) return []
    const app = apps.find((a) => a.code === activeAppCode)
    if (!app) return []
    return allMenus.filter((m) => m.appId === app.id)
  }

  const filteredMenus = getFilteredMenus()

  // Auto-navigate to first menu item when entering an app with no menu selected
  useEffect(() => {
    if (!activeAppCode || activeMenuCode || loading || filteredMenus.length === 0) return

    // Find the first clickable (leaf) menu item by sequence
    const findFirstLeaf = (items: MenuItem[]): MenuItem | null => {
      for (const item of items) {
        if (!item.isVisible || !item.isActive) continue
        if (item.type === 'group' || (item.children && item.children.length > 0)) {
          const children = (item.children || []).slice().sort((a, b) => a.sequence - b.sequence)
          const leaf = findFirstLeaf(children)
          if (leaf) return leaf
        } else {
          return item
        }
      }
      return null
    }

    const firstItem = findFirstLeaf(filteredMenus)
    if (firstItem) {
      navigateToMenu(firstItem.code)
    }
  }, [activeAppCode, activeMenuCode, loading, filteredMenus.length])

  const handleMenuClick = (item: MenuItem) => {
    navigateToMenu(item.code)
  }

  if (loading) {
    return (
      <SidebarGroup>
        <SidebarGroupLabel>{t('base.menu.menu')}</SidebarGroupLabel>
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
    <>
      {filteredMenus.map((item) => {
        if (!item.isVisible || !item.isActive) return null

        const hasChildren = item.children && item.children.length > 0
        const isActive = activeMenuCode === item.code
        const hasActiveChild = item.children?.some((c) => c.code === activeMenuCode)

        // Render groups as collapsible labeled sidebar sections
        if (item.type === 'group' && hasChildren) {
          return (
            <Collapsible key={item.id} defaultOpen={isActive || hasActiveChild || item.metadata?.defaultOpen !== false} className="group/collapsible">
              <SidebarGroup>
                <SidebarGroupLabel asChild>
                  <CollapsibleTrigger>
                    {item.name}
                    <ChevronRight className="ms-auto h-4 w-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                  </CollapsibleTrigger>
                </SidebarGroupLabel>
                <CollapsibleContent>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {item.children?.map((child) => {
                        if (!child.isVisible || !child.isActive) return null
                        const childIsActive = activeMenuCode === child.code
                        const ChildIcon = getIcon(child.icon)
                        return (
                          <SidebarMenuItem key={child.id}>
                            <SidebarMenuButton
                              tooltip={child.name}
                              isActive={childIsActive}
                              onClick={() => handleMenuClick(child)}
                            >
                              <ChildIcon className="h-4 w-4" />
                              <span>{child.name}</span>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        )
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </CollapsibleContent>
              </SidebarGroup>
            </Collapsible>
          )
        }

        // Render collapsible menus with children
        if (hasChildren) {
          const Icon = getIcon(item.icon)
          return (
            <SidebarGroup key={item.id}>
              <SidebarGroupContent>
                <SidebarMenu>
                  <Collapsible asChild defaultOpen={isActive || hasActiveChild}>
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton tooltip={item.name} isActive={isActive}>
                          <Icon className="h-4 w-4" />
                          <span>{item.name}</span>
                          <ChevronRight className="ms-auto h-4 w-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {item.children?.map((child) => {
                            if (!child.isVisible || !child.isActive) return null
                            const childIsActive = activeMenuCode === child.code
                            return (
                              <SidebarMenuSubItem key={child.id}>
                                <SidebarMenuSubButton
                                  isActive={childIsActive}
                                  onClick={() => handleMenuClick(child)}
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
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        }

        // Render standalone menu items
        const Icon = getIcon(item.icon)
        return (
          <SidebarGroup key={item.id}>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip={item.name}
                    isActive={isActive}
                    onClick={() => handleMenuClick(item)}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.name}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )
      })}
    </>
  )
}
