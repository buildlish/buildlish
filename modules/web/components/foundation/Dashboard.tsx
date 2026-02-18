import React, { useState } from 'react'
import { Navigation } from '../layout/Navigation'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { LogOut, ChevronsUpDown, Settings, Moon, Sun, Languages } from 'lucide-react'
import { useThemeStore } from '@/stores/theme'

interface DashboardProps {
  user: any
  token: string
  onLogout: () => void
}

interface MenuItem {
  id: string
  name: string
  code: string
  path?: string
  description?: string
  model?: string
  view_type?: string
  view_id?: string
}

export const Dashboard: React.FC<DashboardProps> = ({ user, token, onLogout }) => {
  const [activeMenuItem, setActiveMenuItem] = useState<MenuItem | null>(null)
  const [viewInfo, setViewInfo] = useState<{ viewType: string; recordId?: string }>({ viewType: 'list' })
  const { theme, setTheme, direction, setDirection } = useThemeStore()

  const handleMenuClick = (_path: string, item: MenuItem) => {
    setActiveMenuItem(item)
    setViewInfo({ viewType: 'list' })
  }

  const handleViewChange = (info: { viewType: string; recordId?: string }) => {
    setViewInfo(info)
  }

  const renderContent = () => {
    if (!activeMenuItem) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-foreground mb-2">Welcome to Tedred ERP</h2>
            <p className="text-muted-foreground">Select a menu item from the sidebar to get started</p>
          </div>
        </div>
      )
    }

    const ViewRenderer = React.lazy(() =>
      import('../views/ViewRenderer').then(module => ({ default: module.ViewRenderer }))
    )

    return (
      <React.Suspense
        fallback={
          <div className="space-y-4 p-6">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-64 w-full" />
          </div>
        }
      >
        <ViewRenderer
          model={(activeMenuItem as any).model || activeMenuItem.code}
          viewType={(activeMenuItem as any).view_type || 'list'}
          viewId={(activeMenuItem as any).view_id}
          token={token}
          onViewChange={handleViewChange}
        />
      </React.Suspense>
    )
  }

  return (
    <SidebarProvider>
      <Sidebar side={direction === 'rtl' ? 'right' : 'left'}>
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <span className="text-sm font-bold text-primary-foreground">T</span>
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold">Tedred</span>
              <span className="text-xs text-muted-foreground">ERP</span>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent>
          <Navigation
            token={token}
            onMenuClick={handleMenuClick}
            activeMenu={activeMenuItem?.code}
          />
        </SidebarContent>

        <SidebarFooter>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="w-full justify-start gap-2 px-2">
                <Avatar className="h-6 w-6">
                  <AvatarFallback className="text-xs">
                    {(user?.username || 'A').charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate text-sm">{user?.username || 'Admin'}</span>
                <ChevronsUpDown className="ms-auto h-4 w-4 opacity-50" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDirection(direction === 'ltr' ? 'rtl' : 'ltr')}>
                <Languages className="h-4 w-4" />
                {direction === 'ltr' ? 'RTL Mode' : 'LTR Mode'}
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onLogout} className="text-destructive">
                <LogOut className="h-4 w-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ms-1" />
          <Separator orientation="vertical" className="me-2 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                {viewInfo.viewType === 'form' && activeMenuItem ? (
                  <button
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => setViewInfo({ viewType: 'list' })}
                  >
                    {activeMenuItem.name}
                  </button>
                ) : (
                  <BreadcrumbPage>
                    {activeMenuItem?.name || 'Dashboard'}
                  </BreadcrumbPage>
                )}
              </BreadcrumbItem>
              {viewInfo.viewType === 'form' && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>
                      {viewInfo.recordId ? 'Edit' : 'New'}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
              {viewInfo.viewType !== 'form' && activeMenuItem?.description && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <span className="text-xs text-muted-foreground">
                      {activeMenuItem.description}
                    </span>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
        </header>

        <main className="flex-1 overflow-auto p-4 md:p-6">
          {renderContent()}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
