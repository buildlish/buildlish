import React from 'react'
import { Navigation } from '../layout/Navigation'
import { AppList } from './AppList'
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
import { LogOut, ChevronsUpDown, Moon, Sun, Languages, ArrowLeft, LayoutGrid } from 'lucide-react'
import { NotificationBell } from '../notifications/NotificationBell'
import * as LucideIcons from 'lucide-react'
import { useThemeStore } from '@/stores/theme'
import { useNavigationStore } from '@/stores/navigation'
import { ViewRenderer } from '../views/ViewRenderer'
import { DiscussPage } from '../discuss/DiscussPage'

interface DashboardProps {
  user: any
  token: string
  onLogout: () => void
}

function getIconComponent(iconName?: string): React.ElementType {
  if (!iconName) return LayoutGrid
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || LayoutGrid
}

export const Dashboard: React.FC<DashboardProps> = ({ user, token, onLogout }) => {
  const { theme, setTheme, direction, setDirection } = useThemeStore()
  const activeAppCode = useNavigationStore((s) => s.activeAppCode)
  const activeMenuCode = useNavigationStore((s) => s.activeMenuCode)
  const viewType = useNavigationStore((s) => s.viewType)
  const recordId = useNavigationStore((s) => s.recordId)
  const getActiveApp = useNavigationStore((s) => s.getActiveApp)
  const getActiveMenuItem = useNavigationStore((s) => s.getActiveMenuItem)
  const navigateToHome = useNavigationStore((s) => s.navigateToHome)
  const navigateToList = useNavigationStore((s) => s.navigateToList)
  const apps = useNavigationStore((s) => s.apps)
  const setApps = useNavigationStore((s) => s.setApps)

  // Always fetch apps on mount so navigation works after page reload
  React.useEffect(() => {
    if (apps.length > 0) return
    fetch('http://localhost:3000/api/data/apps?limit=100', {
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    })
      .then((r) => r.json())
      .then((result) => {
        const appData = (result.data || []).map((a: any) => ({
          id: a.id, name: a.name, code: a.code, description: a.description,
          icon: a.icon, color: a.color, category: a.category,
          module: a.module, sequence: a.sequence || 10, status: a.status || 'active',
        }))
        appData.sort((a: any, b: any) => a.sequence - b.sequence)
        setApps(appData)
      })
      .catch(() => {})
  }, [token])

  const activeApp = getActiveApp()
  const activeMenuItem = getActiveMenuItem()

  // No app selected → show app launcher grid
  if (!activeAppCode) {
    return (
      <div className="h-screen flex flex-col bg-background">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-6">
          <div className="ms-auto flex items-center gap-1">
            <NotificationBell token={token} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2">
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className="text-xs">
                      {(user?.username || 'A').charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm hidden sm:inline">{user?.username || 'Admin'}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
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
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onLogout} className="text-destructive">
                  <LogOut className="h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="flex-1 overflow-auto">
          <AppList token={token} />
        </main>
      </div>
    )
  }

  // App selected → show sidebar with app menus + content
  const AppIcon = getIconComponent(activeApp?.icon)

  const renderContent = () => {
    // Special-case: Discuss app renders its own full-page component
    if (activeAppCode === 'discuss') {
      return <DiscussPage token={token} />
    }

    if (!activeMenuCode || !activeMenuItem) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-foreground mb-2">{activeApp?.name || 'App'}</h2>
            <p className="text-muted-foreground">{activeApp?.description || 'Select a menu item to get started'}</p>
          </div>
        </div>
      )
    }

    return (
      <ViewRenderer
        model={activeMenuItem.model || activeMenuItem.code}
        viewType={activeMenuItem.view_type || 'list'}
        viewId={activeMenuItem.view_id}
        token={token}
      />
    )
  }

  return (
    <SidebarProvider>
      <Sidebar side={direction === 'rtl' ? 'right' : 'left'}>
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-1">
            <button
              onClick={navigateToHome}
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-accent transition-colors"
              title="Back to Apps"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: activeApp?.color || 'hsl(var(--primary))' }}
            >
              <AppIcon className="h-4 w-4 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold">{activeApp?.name || activeAppCode}</span>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent>
          <Navigation token={token} />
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

      <SidebarInset className="overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ms-1" />
          <Separator orientation="vertical" className="me-2 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <button
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  onClick={navigateToHome}
                >
                  Apps
                </button>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {viewType === 'form' && activeMenuItem ? (
                  <button
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    onClick={navigateToList}
                  >
                    {activeMenuItem.name}
                  </button>
                ) : (
                  <BreadcrumbPage>
                    {activeMenuItem?.name || activeApp?.name || activeAppCode}
                  </BreadcrumbPage>
                )}
              </BreadcrumbItem>
              {viewType === 'form' && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>
                      {recordId ? 'Edit' : 'New'}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ms-auto">
            <NotificationBell token={token} />
          </div>
        </header>

        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-4 md:p-6">
          {renderContent()}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
