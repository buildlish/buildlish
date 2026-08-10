import React from 'react'
import { ArrowLeft, Code2, WandSparkles } from 'lucide-react'
import { AssistantTrigger } from '@buildlish/module-ai/client'
import { Button } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Slot } from '@/core/useComponent'
import { useToken } from '@/core/AppContext'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useDevModeStore } from '@/stores/devmode'
import { useLayoutStore } from '@/stores/layout'
import { useNavigationStore } from '@/stores/navigation'
import { useStudioStore } from '@/stores/studio'
import { HeaderNavigation } from '../HeaderNavigation'
import { NotificationBell } from '../../notifications/NotificationBell'
import { AppShellBreadcrumb } from './AppShellBreadcrumb'
import { getIconComponent } from './icons'
import { ModeSwitcher } from '@buildlish/module-yahya/client'

interface AppShellHeaderProps {
  /**
   * Whether the sidebar is part of the layout. Drives whether we render
   * a SidebarTrigger (sidebar mode) or a standalone back-arrow +
   * persistent topbar nav (topbar mode).
   */
  showSidebar: boolean
}

/**
 * The shell's top header bar. Composes:
 *   - back-to-launcher control (sidebar trigger or back arrow)
 *   - app identity (icon + name) in topbar mode
 *   - HeaderNavigation in topbar mode
 *   - Breadcrumb
 *   - Assistant + header slot + studio + devmode toggles + notifications
 */
export const AppShellHeader: React.FC<AppShellHeaderProps> = ({ showSidebar }) => {
  const token = useToken() || ''
  const { t } = useTranslation()
  const { config } = useLayoutStore()
  const devMode = useDevModeStore()
  const studioMode = useStudioStore()
  const viewType = useNavigationStore((s) => s.viewType)
  const activeAppCode = useNavigationStore((s) => s.activeAppCode)
  const getActiveApp = useNavigationStore((s) => s.getActiveApp)
  const getActiveMenuItem = useNavigationStore((s) => s.getActiveMenuItem)
  const navigateToHome = useNavigationStore((s) => s.navigateToHome)

  const activeApp = getActiveApp()
  const activeMenuItem = getActiveMenuItem()
  const AppIcon = getIconComponent(activeApp?.icon)
  const isTopbar = config.mode === 'topbar'

  const handleToggleStudio = () => {
    if (!studioMode.enabled) {
      studioMode.setContext(
        activeMenuItem?.model || null,
        null,
        viewType || 'list',
      )
    }
    studioMode.toggle()
  }

  return (
    <header
      // marginRight reserves space on the right for the docked
      // AssistantPanel (--assistant-dock-width is published on
      // documentElement by AssistantPanel; unset → 0). Without it,
      // the header sits FULL-WIDTH under the fixed assistant panel:
      // the right-cluster (NotificationBell, Studio, etc.) ends up
      // hidden behind the panel, and the absolutely-centered
      // ModeSwitcher reads as off-center because its 50% is taken
      // against the full header width, not the visible portion.
      // Using marginRight (not paddingRight) keeps the existing
      // `px-[--page-padding-x]` page padding intact instead of
      // collapsing it into the dock-width reservation.
      style={{ marginRight: 'var(--assistant-dock-width, 0px)' }}
      className={cn(
        // Subtle backdrop-blur instead of a hard white stripe. Keeps
        // the "floating controls" feel from the prior borderless look
        // while still giving a clear visual boundary against the
        // sidebar — without one, sidebar-header text and breadcrumb
        // text wrap into the same physical row and read as one mess.
        'relative flex h-header shrink-0 items-center gap-2 px-[--page-padding-x] md:px-[--page-padding-x-md] transition-[margin] duration-normal bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border/40',
        config.header.sticky && 'sticky top-0 z-sticky',
      )}
    >
      {showSidebar && <SidebarTrigger className="-ms-1" />}

      {!showSidebar && (
        <>
          <button
            onClick={navigateToHome}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-accent transition-colors duration-fast"
            title={t('base.shell.back_to_apps')}
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </button>
          {activeApp && (
            <div className="flex items-center gap-2 me-1">
              <div
                className="flex h-7 w-7 items-center justify-center rounded-md shrink-0"
                style={{ backgroundColor: activeApp.color || 'hsl(var(--primary))' }}
              >
                <AppIcon className="h-3.5 w-3.5 text-white" />
              </div>
              <span className="text-sm font-semibold hidden sm:inline">
                {t(`${activeApp.code}.app.name`) === 'name'
                  ? activeApp.name
                  : t(`${activeApp.code}.app.name`)}
              </span>
            </div>
          )}
          {isTopbar && <HeaderNavigation token={token} />}
        </>
      )}

      <AppShellBreadcrumb />

      {/* Mode switcher — absolutely centered in the topbar so its
          position doesn't depend on breadcrumb / right-cluster widths.
          Hidden on narrow viewports where the breadcrumb already
          competes for room; the switcher stays reachable via the
          assistant menu / keyboard shortcuts there. */}
      <div className="hidden md:flex absolute left-1/2 -translate-x-1/2 pointer-events-none">
        <div className="pointer-events-auto">
          <ModeSwitcher />
        </div>
      </div>

      <div className="ms-auto flex items-center gap-1.5">
        <AssistantTrigger variant="topbar" />
        {/* Header-action slot — modules can inject toolbar buttons. */}
        <Slot
          name="slot.header.actions"
          context={{ model: activeMenuItem?.model }}
          slotProps={{ token, activeMenuItem, activeApp, activeAppCode }}
          className="flex items-center gap-2"
        />
        <Button
          variant={studioMode.enabled ? 'default' : 'ghost'}
          size="icon"
          className={cn(
            'h-8 w-8',
            studioMode.enabled && 'bg-violet-600 hover:bg-violet-500 text-white',
          )}
          title={studioMode.enabled ? 'Exit Studio' : 'Open Studio'}
          onClick={handleToggleStudio}
        >
          <WandSparkles className="h-4 w-4" />
        </Button>
        {devMode.enabled && (
          <Button
            variant={devMode.panelOpen ? 'default' : 'ghost'}
            size="icon"
            className="h-8 w-8"
            title={t('base.dev.toggle_panel')}
            onClick={() => devMode.setPanelOpen(!devMode.panelOpen)}
          >
            <Code2 className="h-4 w-4" />
          </Button>
        )}
        <NotificationBell token={token} />
      </div>
    </header>
  )
}
