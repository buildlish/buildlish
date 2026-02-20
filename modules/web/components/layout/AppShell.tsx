import React from 'react'
import { Navigation } from './Navigation'
import { AppLauncher } from './AppLauncher'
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
import { LogOut, ChevronsUpDown, Moon, Sun, ArrowLeft, LayoutGrid, UserCircle, Code2 } from 'lucide-react'
import { NotificationBell } from '../notifications/NotificationBell'
import * as LucideIcons from 'lucide-react'
import { useThemeStore } from '@/stores/theme'
import { useLocaleStore } from '@/stores/locale'
import { useDevModeStore } from '@/stores/devmode'
import { MyAccountDialog } from './MyAccountDialog'
import { useNavigationStore } from '@/stores/navigation'
import { ViewRenderer } from '../views/ViewRenderer'
import { DevPanel } from '../dev/DevPanel'
import { getPage } from '@/lib/pageRegistry'
import { useTranslation } from '@/lib/i18n'

interface AppShellProps {
  user: any
  token: string
  onLogout: () => void
  onUserUpdated: (user: any) => void
}

function getIconComponent(iconName?: string): React.ElementType {
  if (!iconName) return LayoutGrid
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || LayoutGrid
}

export const AppShell: React.FC<AppShellProps> = ({ user, token, onLogout, onUserUpdated }) => {
  const { theme, setTheme } = useThemeStore()
  const direction = useLocaleStore((s) => s.direction)
  const devMode = useDevModeStore()
  const [accountOpen, setAccountOpen] = React.useState(false)
  const { t } = useTranslation()
  const activeAppCode = useNavigationStore((s) => s.activeAppCode)
  const activeMenuCode = useNavigationStore((s) => s.activeMenuCode)
  const viewType = useNavigationStore((s) => s.viewType)
  const recordId = useNavigationStore((s) => s.recordId)
  const recordName = useNavigationStore((s) => s.recordName)
  const getActiveApp = useNavigationStore((s) => s.getActiveApp)
  const getActiveMenuItem = useNavigationStore((s) => s.getActiveMenuItem)
  const navigateToHome = useNavigationStore((s) => s.navigateToHome)
  const navigateToList = useNavigationStore((s) => s.navigateToList)
  const apps = useNavigationStore((s) => s.apps)
  const setApps = useNavigationStore((s) => s.setApps)

  // Always fetch apps on mount so navigation works after page reload
  React.useEffect(() => {
    if (apps.length > 0) return
    fetch('/api/data/apps?limit=100', {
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

  // Shared user dropdown used in both app-launcher header and sidebar footer
  const renderUserDropdown = (align: 'start' | 'end' = 'end', compact = false) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size={compact ? 'sm' : 'default'} className={compact ? 'gap-2' : 'w-full justify-start gap-2 px-2'}>
          <Avatar className="h-6 w-6">
            <AvatarFallback className="text-xs">
              {(user?.displayName || user?.username || '?').charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className={compact ? 'text-sm hidden sm:inline' : 'truncate text-sm'}>{user?.displayName || user?.username}</span>
          {!compact && <ChevronsUpDown className="ms-auto h-4 w-4 opacity-50" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-56">
        <DropdownMenuLabel>{t('base.shell.my_account')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setAccountOpen(true)}>
          <UserCircle className="h-4 w-4" />
          {t('base.shell.profile')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === 'dark' ? t('base.pref.light_mode') : t('base.pref.dark_mode')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => devMode.toggle()}>
          <Code2 className="h-4 w-4" />
          {devMode.enabled ? 'Disable Dev Mode' : 'Enable Dev Mode'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onLogout} className="text-destructive">
          <LogOut className="h-4 w-4" />
          {t('base.action.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  // No app selected → show app launcher grid
  if (!activeAppCode) {
    return (
      <div className="h-screen flex flex-col bg-background">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b px-6">
          <div className="ms-auto flex items-center gap-1">
            <NotificationBell token={token} />
            {renderUserDropdown('end', true)}
          </div>
        </header>
        <main className="flex-1 overflow-auto">
          <AppLauncher token={token} />
        </main>
        <MyAccountDialog
          open={accountOpen}
          onOpenChange={setAccountOpen}
          user={user}
          token={token}
          onLogout={onLogout}
          onUserUpdated={onUserUpdated}
        />
      </div>
    )
  }

  // App selected → show sidebar with app menus + content
  const AppIcon = getIconComponent(activeApp?.icon)

  const renderContent = () => {
    // Page component from menu metadata (e.g. discuss_page, settings_panel)
    const componentName = activeMenuItem?.metadata?.component
    if (componentName) {
      const PageComponent = getPage(componentName)
      if (PageComponent) return <PageComponent token={token} user={user} />
    }

    if (!activeMenuCode || !activeMenuItem) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-foreground mb-2">{activeApp?.name || 'App'}</h2>
            <p className="text-muted-foreground">{activeApp?.description || t('base.shell.select_menu')}</p>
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
              title={t('base.shell.back_to_apps')}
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
          {renderUserDropdown('start')}
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="overflow-hidden">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ms-1" />
          <Separator orientation="vertical" className="me-2 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <button
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  onClick={navigateToHome}
                >
                  {t('base.shell.apps')}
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
                      {recordId ? (recordName || '...') : t('base.view.new')}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ms-auto flex items-center gap-1">
            {devMode.enabled && (
              <Button
                variant={devMode.panelOpen ? 'default' : 'ghost'}
                size="icon"
                className="h-7 w-7"
                title="Toggle Dev Panel"
                onClick={() => devMode.setPanelOpen(!devMode.panelOpen)}
              >
                <Code2 className="h-3.5 w-3.5" />
              </Button>
            )}
            <NotificationBell token={token} />
          </div>
        </header>

        <main className={`flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-4 md:p-6 ${devMode.enabled && devMode.panelOpen && devMode.position === 'bottom' ? 'pb-[360px]' : ''}`}>
          {renderContent()}
        </main>
      </SidebarInset>

      {devMode.enabled && activeMenuItem?.model && (
        <DevPanel model={activeMenuItem.model} token={token} />
      )}

      <MyAccountDialog
        open={accountOpen}
        onOpenChange={setAccountOpen}
        user={user}
        token={token}
        onLogout={onLogout}
        onUserUpdated={onUserUpdated}
      />
    </SidebarProvider>
  )
}
