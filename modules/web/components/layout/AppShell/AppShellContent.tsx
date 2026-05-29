import React from 'react'
import { useCurrentUser, useToken } from '@/core/AppContext'
import { useTranslation } from '@/lib/i18n'
import { getPage } from '@/lib/pageRegistry'
import { cn } from '@/lib/utils'
import { useDevModeStore } from '@/stores/devmode'
import { useNavigationStore } from '@/stores/navigation'
import { ViewRenderer } from '../../views/ViewRenderer'

/**
 * Inner content router. Decides what to render in the main area based
 * on the active menu item:
 *
 *   1. menu.metadata.component  → resolve via pageRegistry (e.g. settings panel)
 *   2. menu.action_type=url     → open in new tab / navigate
 *   3. menu.model               → <ViewRenderer />
 *   4. no menu selected         → app landing state
 *   5. menu without a model     → "select a sub-item" hint
 *
 * Also owns the <main> wrapper styling, including the full-page mode
 * (hides overflow + drops padding) and the dev-panel bottom offset.
 */
export const AppShellContent: React.FC = () => {
  const { t } = useTranslation()
  const user = useCurrentUser()
  const token = useToken() || ''
  const devMode = useDevModeStore()
  const activeMenuCode = useNavigationStore((s) => s.activeMenuCode)
  const getActiveApp = useNavigationStore((s) => s.getActiveApp)
  const getActiveMenuItem = useNavigationStore((s) => s.getActiveMenuItem)

  const activeApp = getActiveApp()
  const activeMenuItem = getActiveMenuItem()

  const body = (() => {
    const componentName = activeMenuItem?.metadata?.component
    if (componentName) {
      const PageComponent = getPage(componentName)
      if (PageComponent) return <PageComponent token={token} user={user} />
    }

    if (!activeMenuCode || !activeMenuItem) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-foreground mb-2">
              {activeApp?.name || 'App'}
            </h2>
            <p className="text-muted-foreground">
              {activeApp?.description || t('base.shell.select_menu')}
            </p>
          </div>
        </div>
      )
    }

    const actionType = activeMenuItem.action_type

    if (actionType === 'url' && activeMenuItem.url) {
      const target = activeMenuItem.target || '_blank'
      if (target === '_blank') {
        window.open(activeMenuItem.url, '_blank')
      } else {
        window.location.href = activeMenuItem.url
      }
      return null
    }

    if (activeMenuItem.model) {
      return (
        <ViewRenderer
          model={activeMenuItem.model}
          viewType={activeMenuItem.view_type || 'list'}
          viewId={activeMenuItem.view_id}
          token={token}
        />
      )
    }

    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-foreground mb-2">
            {t(activeMenuItem.name || activeMenuItem.code)}
          </h2>
          <p className="text-muted-foreground">{t('base.shell.select_menu')}</p>
        </div>
      </div>
    )
  })()

  const fullPage = !!activeMenuItem?.metadata?.fullPage

  return (
    <main
      // pr-[--assistant-dock-width] reserves space on the right for the
      // docked AssistantPanel when it's open. The panel writes the var
      // on document.documentElement; closed → var is unset → 0 padding.
      style={{ paddingRight: 'var(--assistant-dock-width, 0px)' }}
      className={cn(
        'flex-1 min-w-0 min-h-0 transition-[padding] duration-200',
        fullPage
          ? 'overflow-hidden'
          : 'overflow-y-auto overflow-x-hidden px-[--page-padding-x] py-4 md:px-[--page-padding-x-md] md:py-5',
        devMode.enabled &&
          devMode.panelOpen &&
          devMode.position === 'bottom' &&
          !fullPage &&
          'pb-[360px]',
      )}
    >
      {body}
    </main>
  )
}
