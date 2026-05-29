import React from 'react'
import { AssistantPanel, AssistantTrigger } from '@buildlish/module-ai/client'
import { ModeSwitcher } from '@buildlish/module-yahya/client'
import { ComponentRegistry } from '@/core/ComponentRegistry'
import { useToken } from '@/core/AppContext'
import { AppLauncher } from '../AppLauncher'
import { NotificationBell } from '../../notifications/NotificationBell'
import { UserMenuDropdown } from './UserMenuDropdown'

interface LauncherFallbackProps {
  onOpenAccount: () => void
}

/**
 * Rendered when no app is selected (`activeAppCode === null`).
 *
 * Intentionally has NO sidebar / no SidebarProvider — clicking "Apps"
 * in any breadcrumb routes here and the layout must visibly collapse
 * back to a launcher. The custom `app.launcher` ComponentRegistry slot
 * lets persona shells swap in their own grid.
 */
export const LauncherFallback: React.FC<LauncherFallbackProps> = ({
  onOpenAccount,
}) => {
  const token = useToken() || ''
  const Launcher = ComponentRegistry.resolve('app.launcher') || AppLauncher

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Borderless launcher header — floating profile + bell only.
          No white stripe, no border. */}
      <header className="relative flex h-header shrink-0 items-center gap-3 bg-transparent px-[--page-padding-x] md:px-[--page-padding-x-md]">
        {/* Centered mode switcher — same placement as the workspace
            shell's topbar so the affordance lives in the same spot. */}
        <div className="hidden md:flex absolute left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="pointer-events-auto">
            <ModeSwitcher />
          </div>
        </div>

        <div className="ms-auto flex items-center gap-1.5">
          <AssistantTrigger variant="topbar" />
          <NotificationBell token={token} />
          <UserMenuDropdown align="end" compact onOpenAccount={onOpenAccount} />
        </div>
      </header>
      <main
        className="flex-1 overflow-auto transition-[padding] duration-200"
        style={{ paddingRight: 'var(--assistant-dock-width, 0px)' }}
      >
        {React.createElement(Launcher as React.ElementType, { token })}
      </main>

      <AssistantPanel />
    </div>
  )
}
