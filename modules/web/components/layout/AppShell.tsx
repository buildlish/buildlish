/**
 * AppShell — thin orchestrator for the admin layout.
 *
 * Composition responsibilities only. Each concern lives in its own file
 * under ./AppShell/ so individual pieces can be re-skinned (UI Kit,
 * persona shells) without touching this file:
 *
 *   AppShell/LauncherFallback    — rendered when no app is selected
 *   AppShell/AppShellSidebar     — collapsible sidebar (Rail + Nav + Footer)
 *   AppShell/AppShellHeader      — header bar (sidebar trigger / breadcrumb / actions)
 *   AppShell/AppShellBreadcrumb  — breadcrumb logic (mode-aware)
 *   AppShell/AppShellContent     — main-area content router (page / view / hint)
 *   AppShell/UserMenuDropdown    — user identity + preferences dropdown
 *   AppShell/useLayoutCssVars    — mirror layout config → CSS custom props
 *   AppShell/useAppFetch         — hydrate navigation store's apps list
 *
 * The component itself is now just: hooks + layout-mode branching +
 * shell-level overlays (account dialog, dev panel, studio, OverlayHost,
 * AssistantPanel, CommandPalette).
 */
import React from 'react'
import { AssistantPanel, AiCursorOverlay, useAssistant } from '@buildlish/module-ai/client'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { useAuth, useCurrentUser, useToken, useUpdateUser } from '@/core/AppContext'
import { loadMakerComponents } from '@/core/loadMakerComponents'
import { OverlayHost } from '@/core/overlay/OverlayHost'
import { useDevModeStore } from '@/stores/devmode'
import { useLayoutStore } from '@/stores/layout'
import { useNavigationStore } from '@/stores/navigation'
import {
  YahyaChatSurface,
  ConversationSidebar,
  AppMentions,
  useYahyaMode,
} from '@buildlish/module-yahya/client'
import { DevPanel } from '../dev/DevPanel'
import { StudioOverlay } from '../studio/StudioOverlay'
import { CommandPalette } from '../views/shared/CommandPalette'
import { TourPlayer } from '../onboarding/TourPlayer'
import { useShouldShowRail } from './CategoryAppRail'
import { MyAccountDialog } from './MyAccountDialog'
import { AppShellContent } from './AppShell/AppShellContent'
import { AppShellHeader } from './AppShell/AppShellHeader'
import { AppShellSidebar } from './AppShell/AppShellSidebar'
import { LauncherFallback } from './AppShell/LauncherFallback'
import { TabStrip } from './AppShell/TabStrip'
import { NotificationBell } from '../notifications/NotificationBell'
import { UserMenuDropdown } from './AppShell/UserMenuDropdown'
import { useAppFetch } from './AppShell/useAppFetch'
import { useLayoutCssVars } from './AppShell/useLayoutCssVars'
import { useTabsStore } from '@/stores/tabs'

export const AppShell: React.FC = () => {
  const user = useCurrentUser()
  const token = useToken() || ''
  const { logout: onLogout } = useAuth()
  const onUserUpdated = useUpdateUser()

  const { config } = useLayoutStore()
  const devMode = useDevModeStore()
  const activeAppCode = useNavigationStore((s) => s.activeAppCode)
  const getActiveMenuItem = useNavigationStore((s) => s.getActiveMenuItem)

  const [accountOpen, setAccountOpen] = React.useState(false)

  // Side-effect hooks. `useShouldShowRail` runs on every render to
  // keep the hook order stable across the launcher-vs-app branch.
  useLayoutCssVars(config)
  useAppFetch(token)
  const showRail = useShouldShowRail()

  React.useEffect(() => {
    loadMakerComponents(token).catch(() => {})
  }, [token])

  // Tab strip ↔ navigation store binding. Every nav store change
  // (sidebar click, smart-button jump, record open) flows back into
  // the active tab's snapshot so its label/route stays in sync, and
  // the very first navigation creates the initial tab automatically
  // — no `initFromCurrentNav` call needed in the host.
  //
  // One bare `.subscribe()` is fine here: `syncFromNav` is idempotent
  // and cheap, the only state it reads/writes is the small `tabs`
  // array, and we already pay one render per nav change anyway.
  React.useEffect(() => {
    useTabsStore.getState().syncFromNav()
    return useNavigationStore.subscribe(() => useTabsStore.getState().syncFromNav())
  }, [])

  // Publish the active app/menu into Yahya's context store. When the
  // panel opens with this set, the welcome greeting swaps from a
  // generic "How can I help?" to "How can I help with {label}?", and
  // the agent gets the current model/route as priming context in the
  // first message.
  const activeMenuItem = getActiveMenuItem()
  React.useEffect(() => {
    if (!activeMenuItem) {
      useAssistant.getState().attachContext(null)
      return
    }
    useAssistant.getState().attachContext({
      kind: activeMenuItem.model ? 'view' : 'route',
      id: activeMenuItem.model || activeMenuItem.code,
      label: activeMenuItem.name || activeMenuItem.code,
    })
  }, [activeMenuItem?.code, activeMenuItem?.model])

  // ── Yahya-mode branch ──────────────────────────────────────────────
  // Wins over both launcher and app branches: when the user picked
  // "Yahya" in the topbar mode switcher, the whole shell collapses to
  // the chat surface. Tools still drive the AiCursorOverlay (mounted
  // here) over whatever artifact / form the assistant renders.
  const yahyaMode = useYahyaMode((s) => s.mode)
  // Apps subscription is read at the top level (rules of hooks) and
  // memoised so the AppMentions popover stays in sync as the
  // navigation store hydrates / refreshes. The yahya module deliberately
  // doesn't import the navigation store — the host wires it.
  const apps = useNavigationStore((s) => s.apps)
  const mentionApps = React.useMemo(
    () => apps.map((a) => ({ code: a.code, name: a.name, description: a.description })),
    [apps],
  )
  if (yahyaMode === 'yahya') {
    // First-name extraction is duplicated from HeroWidget /
    // AppLauncher; keep the fallback chain identical so the greeting
    // reads the same across all three surfaces (workspace launcher,
    // launcher fallback, and the Yahya chat hero).
    const firstName = (user?.firstName || user?.displayName || user?.username || '').split(' ')[0] || ''

    // Conversation sidebar → host navigation. Both callbacks switch
    // OUT of Yahya mode and into the workspace shell so the model
    // view / view-router actually render — leaving us in chat mode
    // would silently swallow the navigation since YahyaChatSurface
    // doesn't host an AppShellContent.
    const setYahyaMode = useYahyaMode.getState().setMode
    const navigateToAppMenu = useNavigationStore.getState().navigateToAppMenu

    const handleViewAllConversations = () => {
      setYahyaMode('workspace')
      navigateToAppMenu('yahya', 'yahya_conversations')
    }

    const handleNavigateContext = (ctx: { kind: string; id?: string; label?: string }) => {
      // Always switch back to the workspace shell — that alone lands
      // the user on their previously-active menu (the same one
      // attachContext was set from in 99% of cases), so even when we
      // can't route precisely the UX is "go back to where you were".
      setYahyaMode('workspace')
      // For `route` kinds the context id IS the menu code; route by
      // code so loaded conversations that were anchored to a different
      // menu still land correctly. `view` kinds store the MODEL name
      // (not a menu code) which navigateToMenu can't resolve, and
      // there's no model→menu helper in the nav store yet; fall back
      // to the mode-switch above for those.
      if (ctx.kind === 'route' && ctx.id) {
        useNavigationStore.getState().navigateToMenu(ctx.id)
      }
    }

    return (
      <>
        <YahyaChatSurface
          userName={firstName || undefined}
          topbarSlot={
            <>
              <NotificationBell token={token} />
              <UserMenuDropdown
                align="end"
                compact
                onOpenAccount={() => setAccountOpen(true)}
              />
            </>
          }
          sidebar={
            <ConversationSidebar
              onViewAll={handleViewAllConversations}
              onNavigateContext={handleNavigateContext}
            />
          }
        />
        <MyAccountDialog
          open={accountOpen}
          onOpenChange={setAccountOpen}
          user={user}
          token={token}
          onLogout={onLogout}
          onUserUpdated={onUserUpdated}
        />
        {/* `@` popover for app references in the composer textarea. */}
        <AppMentions apps={mentionApps} />
        <AiCursorOverlay />
      </>
    )
  }

  // ── Launcher branch ────────────────────────────────────────────────
  if (!activeAppCode) {
    return (
      <>
        <LauncherFallback onOpenAccount={() => setAccountOpen(true)} />
        <MyAccountDialog
          open={accountOpen}
          onOpenChange={setAccountOpen}
          user={user}
          token={token}
          onLogout={onLogout}
          onUserUpdated={onUserUpdated}
        />
        {/* Onboarding guide can highlight UI from the launcher too —
            useful when the agent walks a first-time user to the app
            tile they should click. */}
        <TourPlayer />
        {/* Live Yahya cursor — animates over real DOM when the agent
            performs UI actions (type, click, highlight). Inert when
            no action is queued, so cheap to mount. */}
        <AiCursorOverlay />
      </>
    )
  }

  // ── App branch ─────────────────────────────────────────────────────
  const showSidebar = config.mode !== 'topbar'
  const showHeader = config.header.visible

  // When the rail is active we widen the whole sidebar so the menu has
  // breathing room next to the 76-px labelled rail. 22.5rem (~360px)
  // leaves about 284px for the menu column. SidebarResizer can widen
  // it further per-user via localStorage.
  const sidebarWidthStyle = showRail
    ? ({ '--sidebar-width': '22.5rem' } as React.CSSProperties)
    : undefined

  return (
    <SidebarProvider style={sidebarWidthStyle}>
      <CommandPalette token={token} />

      {showSidebar && (
        <AppShellSidebar onOpenAccount={() => setAccountOpen(true)} />
      )}

      <SidebarInset className="overflow-hidden">
        {showHeader && <AppShellHeader showSidebar={showSidebar} />}
        {/* Tab strip sits BELOW the header (which still owns shell
            controls + breadcrumb) and ABOVE the content. Renders
            itself null when no tabs are open so the bare app
            launcher doesn't get a phantom empty strip. */}
        <TabStrip />
        <AppShellContent />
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

      {/* Odoo Studio-style live editor overlay. */}
      <StudioOverlay />

      {/* Hosts dialogs / sheets / wizards opened via Overlay.open() or
          Action.run(). One host per shell so any code path can show
          custom UI without prop drilling. */}
      <OverlayHost />

      {/* Yahya — global AI assistant. Cmd+K and the topbar trigger work
          from every screen because it lives at the shell root. */}
      <AssistantPanel />

      {/* Live Yahya cursor — animates over real DOM when the agent
          types into form fields, clicks buttons, or highlights
          targets. Inert when idle. */}
      <AiCursorOverlay />

      {/* Onboarding guide overlay — listens on the user's socket.io
          room for `ui:highlight` + `ui:tour_start` events emitted by
          HighlightUiSkill / StartTourSkill, then renders a spotlight
          + step card pinned to the matched DOM element. Inert until
          an event arrives, so cheap to mount globally. */}
      <TourPlayer />
    </SidebarProvider>
  )
}
