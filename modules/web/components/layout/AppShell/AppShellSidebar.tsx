import React from 'react'
import { ArrowLeft } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from '@/components/ui/sidebar'
import { ComponentRegistry } from '@/core/ComponentRegistry'
import { useTranslation } from '@/lib/i18n'
import { useLayoutStore } from '@/stores/layout'
import { useNavigationStore } from '@/stores/navigation'
import { useToken } from '@/core/AppContext'
import { CategoryAppRail } from '../CategoryAppRail'
import { Navigation } from '../Navigation'
import { SidebarResizer } from '../SidebarResizer'
import { UserMenuDropdown } from './UserMenuDropdown'
import { getIconComponent } from './icons'

interface AppShellSidebarProps {
  onOpenAccount: () => void
}

/**
 * The collapsible sidebar shown in sidebar-mode layouts.
 *
 * Layout: [CategoryAppRail | Header + Navigation + Footer]
 *   - Rail (left): top-level app categories; AppShell hides it when
 *     useShouldShowRail() returns false.
 *   - Header: app icon + back-to-launcher button.
 *   - Content: registry-resolvable layout.navigation (defaults to Navigation).
 *   - Footer: UserMenuDropdown.
 *
 * SidebarRail (shadcn) handles icon-collapse. SidebarResizer (custom)
 * handles per-user width drag — they coexist.
 */
export const AppShellSidebar: React.FC<AppShellSidebarProps> = ({
  onOpenAccount,
}) => {
  const { t } = useTranslation()
  const token = useToken() || ''
  const { config } = useLayoutStore()
  const activeAppCode = useNavigationStore((s) => s.activeAppCode)
  const getActiveApp = useNavigationStore((s) => s.getActiveApp)
  const navigateToHome = useNavigationStore((s) => s.navigateToHome)

  const activeApp = getActiveApp()
  const AppIcon = getIconComponent(activeApp?.icon)
  const NavigationComponent =
    ComponentRegistry.resolve('layout.navigation') || Navigation

  const appLabel = activeApp
    ? t(`${activeApp.code}.app.name`) === 'name'
      ? activeApp.name
      : t(`${activeApp.code}.app.name`)
    : activeAppCode

  return (
    <Sidebar
      collapsible={config.sidebar.collapsible ? 'icon' : 'none'}
      side={config.sidebar.position}
    >
      <div className="flex h-full w-full">
        <CategoryAppRail />
        <div className="flex flex-col flex-1 min-w-0 h-full">
          <SidebarHeader className="border-b border-sidebar-border/40 p-2">
            <button
              onClick={navigateToHome}
              className="group flex items-center gap-2 px-2 h-9 rounded-lg hover:bg-sidebar-accent/70 active:bg-sidebar-accent transition-colors w-full text-start"
              title={t('base.shell.back_to_apps')}
              aria-label={t('base.shell.back_to_apps')}
            >
              <div
                className="flex h-6 w-6 items-center justify-center rounded-md shrink-0"
                style={{ backgroundColor: activeApp?.color || 'hsl(var(--primary))' }}
              >
                <AppIcon className="h-3.5 w-3.5 text-white" />
              </div>
              <span className="flex-1 min-w-0 text-[13px] font-semibold tracking-tight truncate">
                {appLabel}
              </span>
              <ArrowLeft className="h-3.5 w-3.5 text-sidebar-foreground/30 opacity-0 group-hover:opacity-100 transition-opacity rtl:rotate-180 shrink-0" />
            </button>
          </SidebarHeader>

          <SidebarContent>
            {React.createElement(NavigationComponent as React.ElementType, { token })}
          </SidebarContent>

          <SidebarFooter>
            <UserMenuDropdown align="start" onOpenAccount={onOpenAccount} />
          </SidebarFooter>
        </div>
      </div>
      <SidebarResizer />
      <SidebarRail />
    </Sidebar>
  )
}
