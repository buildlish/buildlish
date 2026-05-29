import React from 'react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { useTranslation } from '@/lib/i18n'
import { useLayoutStore } from '@/stores/layout'
import { type MenuItem, useNavigationStore } from '@/stores/navigation'

/**
 * Walk the (nested) menu tree and return the chain of items from the
 * root down to `targetCode`, inclusive. Returns [] if not found.
 *
 * Used by the breadcrumb so nested entries like
 *   Configuration > Categories > Sub-category
 * render the full ancestor trail instead of just the leaf.
 */
function findMenuPath(items: MenuItem[], targetCode: string): MenuItem[] {
  for (const item of items) {
    if (item.code === targetCode) return [item]
    if (item.children) {
      const childPath = findMenuPath(item.children, targetCode)
      if (childPath.length) return [item, ...childPath]
    }
  }
  return []
}

/**
 * Header breadcrumb. Mode-aware and de-duplicated against the chrome
 * around it.
 *
 *   sidebar mode + list view:  <Ancestor> > … > <MenuName>
 *   sidebar mode + form view:  <Ancestor> > … > <MenuName (link)> > <recordName | "New">
 *   topbar mode  + list view:  (empty — HeaderNavigation handles it)
 *   topbar mode  + form view:  <Ancestor> > … > <MenuName (link)> > <recordName | "New">
 *
 * The "Apps > <AppName>" prefix is intentionally omitted: the sidebar
 * header already shows the app icon + name AND is the back-to-apps
 * button, so repeating it in the breadcrumb caused the two pieces of
 * chrome to mash together. In topbar mode it's omitted because
 * HeaderNavigation already provides up-navigation.
 *
 * Group ancestors (menu items with children but no `model`) render as
 * plain text rather than buttons — clicking a group header doesn't
 * navigate anywhere meaningful.
 */
export const AppShellBreadcrumb: React.FC = () => {
  const { t } = useTranslation()
  const { config } = useLayoutStore()
  const viewType = useNavigationStore((s) => s.viewType)
  const recordId = useNavigationStore((s) => s.recordId)
  const recordName = useNavigationStore((s) => s.recordName)
  const menuItems = useNavigationStore((s) => s.menuItems)
  const activeMenuCode = useNavigationStore((s) => s.activeMenuCode)
  const navigateToMenu = useNavigationStore((s) => s.navigateToMenu)
  const navigateToList = useNavigationStore((s) => s.navigateToList)

  const isTopbar = config.mode === 'topbar'
  const isForm = viewType === 'form'

  // Topbar list view shows nothing — HeaderNavigation owns this row.
  if (isTopbar && !isForm) return null
  if (!activeMenuCode) return null

  const path = findMenuPath(menuItems, activeMenuCode)
  if (path.length === 0) return null

  const leaf = path[path.length - 1]!
  const ancestors = path.slice(0, -1)

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {ancestors.map((ancestor) => {
          // Ancestors that resolve to a real screen are clickable;
          // pure group headers (no model, no own view) render as text.
          const navigable = !!ancestor.model || ancestor.action_type === 'url'
          return (
            <React.Fragment key={ancestor.code}>
              <BreadcrumbItem>
                {navigable ? (
                  <button
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => navigateToMenu(ancestor.code)}
                  >
                    {t(ancestor.name)}
                  </button>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {t(ancestor.name)}
                  </span>
                )}
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </React.Fragment>
          )
        })}

        <BreadcrumbItem>
          {isForm ? (
            <button
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              onClick={navigateToList}
            >
              {t(leaf.name)}
            </button>
          ) : (
            <BreadcrumbPage>{t(leaf.name)}</BreadcrumbPage>
          )}
        </BreadcrumbItem>

        {isForm && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>
                {recordId ? recordName || '...' : t('base.view.new')}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
