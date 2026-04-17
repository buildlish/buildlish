import React from "react";
import { Navigation } from "./Navigation";
import { AppLauncher } from "./AppLauncher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LogOut,
  ChevronsUpDown,
  Moon,
  Sun,
  ArrowLeft,
  LayoutGrid,
  UserCircle,
  Code2,
  RefreshCw,
  Pencil,
  WandSparkles,
} from "lucide-react";
import { NotificationBell } from "../notifications/NotificationBell";
import * as LucideIcons from "lucide-react";
import { useThemeStore } from "@/stores/theme";
import { useDevModeStore } from "@/stores/devmode";
import { useLayoutStore } from "@/stores/layout";
import { MyAccountDialog } from "./MyAccountDialog";
import { useNavigationStore } from "@/stores/navigation";
import { ViewRenderer } from "../views/ViewRenderer";
import { DevPanel } from "../dev/DevPanel";
import { getPage } from "@/lib/pageRegistry";
import { useTranslation } from "@/lib/i18n";
import { CommandPalette } from "../views/shared/CommandPalette";
import { cn } from "@/lib/utils";
import { Slot } from "@/core/useComponent";
import { ComponentRegistry } from "@/core/ComponentRegistry";
import { useAuth, useCurrentUser, useToken, useUpdateUser } from "@/core/AppContext";
import { HeaderNavigation } from "./HeaderNavigation";
import { loadMakerComponents } from "@/core/loadMakerComponents";
import { StudioOverlay } from "../studio/StudioOverlay";
import { useStudioStore } from "@/stores/studio";

function getIconComponent(iconName?: string): React.ElementType {
  if (!iconName) return LayoutGrid;
  const pascalName = iconName
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join("");
  return (LucideIcons as any)[pascalName] || LayoutGrid;
}

export const AppShell: React.FC = () => {
  // Industry-standard hooks — like React-Admin's useGetIdentity() + useLogout()
  const user = useCurrentUser();
  const token = useToken() || "";
  const { logout: onLogout } = useAuth();
  const onUserUpdated = useUpdateUser();

  const { theme, setTheme } = useThemeStore();
  const { config } = useLayoutStore();
  const devMode = useDevModeStore();
  const studioMode = useStudioStore();
  const [accountOpen, setAccountOpen] = React.useState(false);
  const [reloading, setReloading] = React.useState(false);
  const { t } = useTranslation();

  // Apply layout config as CSS custom properties on <html>
  React.useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--header-height", config.header.height);
    root.style.setProperty("--sidebar-width-default", config.sidebar.width);
    root.style.setProperty("--page-padding-x", config.content.padding);
    root.style.setProperty(
      "--page-padding-x-md",
      config.content.fullWidth ? config.content.padding : `calc(${config.content.padding} + 0.5rem)`,
    );
  }, [
    config.header.height,
    config.sidebar.width,
    config.content.padding,
    config.content.fullWidth,
  ]);

  // Load Maker custom components into ComponentRegistry on mount
  React.useEffect(() => {
    loadMakerComponents(token).catch(() => {});
  }, [token]);
  const activeAppCode = useNavigationStore((s) => s.activeAppCode);
  const activeMenuCode = useNavigationStore((s) => s.activeMenuCode);
  const viewType = useNavigationStore((s) => s.viewType);
  const recordId = useNavigationStore((s) => s.recordId);
  const recordName = useNavigationStore((s) => s.recordName);
  const getActiveApp = useNavigationStore((s) => s.getActiveApp);
  const getActiveMenuItem = useNavigationStore((s) => s.getActiveMenuItem);
  const navigateToHome = useNavigationStore((s) => s.navigateToHome);
  const navigateToList = useNavigationStore((s) => s.navigateToList);
  const apps = useNavigationStore((s) => s.apps);
  const setApps = useNavigationStore((s) => s.setApps);

  // Always fetch apps on mount so navigation works after page reload
  React.useEffect(() => {
    if (apps.length > 0) return;
    const controller = new AbortController();
    let cancelled = false;

    const fetchApps = (retries = 8) => {
      if (cancelled) return;
      const domain = encodeURIComponent(JSON.stringify([['status','=','installed'],['isActive','=',true],['icon','!=',null]]));
      fetch(`/api/v1/modules?limit=100&domain=${domain}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
      })
        .then((r) => {
          if (cancelled) return null;
          if ((r.status === 503 || r.status === 404) && retries > 0) {
            setTimeout(() => fetchApps(retries - 1), 3000);
            return null;
          }
          return r.json();
        })
        .then((result) => {
          if (!result || cancelled) return;
          const appData = (result.data || []).map((a: any) => ({
            id: a.id,
            name: a.name,
            code: a.code,
            description: a.description,
            icon: a.icon,
            color: a.color,
            category: a.category,
            module: a.code,
            sequence: a.sequence || 10,
            status: "active",
          }));
          appData.sort((a: any, b: any) => a.sequence - b.sequence);
          setApps(appData);
        })
        .catch(() => {
          if (!cancelled && retries > 0) setTimeout(() => fetchApps(retries - 1), 3000);
        });
    };
    fetchApps();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [token]);

  const activeApp = getActiveApp();
  const activeMenuItem = getActiveMenuItem();

  // Shared user dropdown used in both app-launcher header and sidebar footer
  const renderUserDropdown = (
    align: "start" | "end" = "end",
    compact = false,
  ) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? "sm" : "default"}
          className={compact ? "gap-2" : "w-full justify-start gap-2 px-2"}
        >
          <Avatar className="h-6 w-6">
            <AvatarFallback className="text-xs">
              {(user?.displayName || user?.username || "?")
                .charAt(0)
                .toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span
            className={
              compact ? "text-sm hidden sm:inline" : "truncate text-sm"
            }
          >
            {user?.displayName || user?.username}
          </span>
          {!compact && (
            <ChevronsUpDown className="ms-auto h-4 w-4 opacity-50" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-56">
        <DropdownMenuLabel>{t("base.shell.my_account")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setAccountOpen(true)}>
          <UserCircle className="h-4 w-4" />
          {t("base.shell.profile")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
          {theme === "dark"
            ? t("base.pref.light_mode")
            : t("base.pref.dark_mode")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => devMode.toggle()}>
          <Code2 className="h-4 w-4" />
          {devMode.enabled
            ? t("base.dev.disable_mode")
            : t("base.dev.enable_mode")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => {
          if (!studioMode.enabled) {
            studioMode.setContext(activeMenuItem?.model || null, null, viewType || "list");
          }
          studioMode.toggle();
        }}>
          <WandSparkles className="h-4 w-4" />
          {studioMode.enabled ? "Exit Studio" : "Open Studio"}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={reloading}
          onClick={async () => {
            setReloading(true);
            try {
              const res = await fetch("/api/admin/reload", {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
              });
              const data = await res.json();
              if (data.success) {
                window.location.reload();
              }
            } catch {
            } finally {
              setReloading(false);
            }
          }}
        >
          <RefreshCw className={`h-4 w-4 ${reloading ? "animate-spin" : ""}`} />
          {reloading ? t("base.dev.reloading") : t("base.dev.reload_modules")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onLogout} className="text-destructive">
          <LogOut className="h-4 w-4" />
          {t("base.action.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  // No app selected → show app launcher grid
  if (!activeAppCode) {
    return (
      <div className="h-screen flex flex-col bg-background">
        <header className="flex h-header shrink-0 items-center gap-3 border-b border-border/50 bg-background/70 backdrop-blur-xl shadow-xs px-[--page-padding-x] md:px-[--page-padding-x-md]">
          <div className="ms-auto flex items-center gap-1.5">
            <NotificationBell token={token} />
            {renderUserDropdown("end", true)}
          </div>
        </header>
        <main className="flex-1 overflow-auto">
          {React.createElement(
            ComponentRegistry.resolve("app.launcher") || AppLauncher,
            { token },
          )}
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
    );
  }

  // App selected → show sidebar with app menus + content
  const AppIcon = getIconComponent(activeApp?.icon);

  const renderContent = () => {
    // Page component from menu metadata (e.g. discuss_page, settings_panel)
    const componentName = activeMenuItem?.metadata?.component;
    if (componentName) {
      const PageComponent = getPage(componentName);
      if (PageComponent) return <PageComponent token={token} user={user} />;
    }

    if (!activeMenuCode || !activeMenuItem) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-foreground mb-2">
              {activeApp?.name || "App"}
            </h2>
            <p className="text-muted-foreground">
              {activeApp?.description || t("base.shell.select_menu")}
            </p>
          </div>
        </div>
      );
    }

    const actionType = activeMenuItem.action_type;

    // URL action — open in new tab or navigate
    if (actionType === "url" && activeMenuItem.url) {
      const target = activeMenuItem.target || "_blank";
      if (target === "_blank") {
        window.open(activeMenuItem.url, "_blank");
      } else {
        window.location.href = activeMenuItem.url;
      }
      return null;
    }

    // View action or menu with a model — render ViewRenderer
    if (activeMenuItem.model) {
      return (
        <ViewRenderer
          model={activeMenuItem.model}
          viewType={activeMenuItem.view_type || "list"}
          viewId={activeMenuItem.view_id}
          token={token}
        />
      );
    }

    // Menu without a model or unhandled action_type — show landing page
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-foreground mb-2">
            {t(activeMenuItem.name || activeMenuItem.code)}
          </h2>
          <p className="text-muted-foreground">{t("base.shell.select_menu")}</p>
        </div>
      </div>
    );
  };

  // Determine if sidebar should be shown based on layout mode
  const showSidebar = config.mode !== "topbar";
  const showHeader = config.header.visible;

  return (
    <SidebarProvider>
      <CommandPalette token={token} />
      {showSidebar && (
        <Sidebar
          collapsible={config.sidebar.collapsible ? "icon" : "none"}
          side={config.sidebar.position}
        >
          <SidebarHeader>
            <div className="flex items-center gap-2.5 px-2 py-2">
              <button
                onClick={navigateToHome}
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-accent active:bg-accent/80 transition-colors duration-fast"
                title={t("base.shell.back_to_apps")}
                aria-label={t("base.shell.back_to_apps")}
              >
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              </button>
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg shrink-0 shadow-xs"
                style={{
                  backgroundColor: activeApp?.color || "hsl(var(--primary))",
                }}
              >
                <AppIcon className="h-4 w-4 text-white" />
              </div>
              <span className="text-sm font-semibold truncate leading-tight">
                {activeApp
                  ? t(`${activeApp.code}.app.name`) === "name"
                    ? activeApp.name
                    : t(`${activeApp.code}.app.name`)
                  : activeAppCode}
              </span>
            </div>
          </SidebarHeader>

          <SidebarContent>
            {React.createElement(
              ComponentRegistry.resolve("layout.navigation") || Navigation,
              { token },
            )}
          </SidebarContent>

          <SidebarFooter>{renderUserDropdown("start")}</SidebarFooter>
          <SidebarRail />
        </Sidebar>
      )}

      <SidebarInset className="overflow-hidden">
        {showHeader && (
        <header
          className={cn(
            "flex h-header shrink-0 items-center gap-2 border-b border-border/50 px-[--page-padding-x] md:px-[--page-padding-x-md] transition-all duration-normal",
            config.header.sticky && "sticky top-0 z-sticky bg-background/70 backdrop-blur-xl shadow-xs",
            !config.header.sticky && "bg-card/30",
          )}
        >
          {showSidebar && <SidebarTrigger className="-ms-1" />}
          {!showSidebar && (
            <>
              <button
                onClick={navigateToHome}
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-accent transition-colors duration-fast"
                title={t("base.shell.back_to_apps")}
              >
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              </button>
              {activeApp && (
                <div className="flex items-center gap-2 me-1">
                  <div
                    className="flex h-7 w-7 items-center justify-center rounded-md shrink-0"
                    style={{
                      backgroundColor: activeApp.color || "hsl(var(--primary))",
                    }}
                  >
                    <AppIcon className="h-3.5 w-3.5 text-white" />
                  </div>
                  <span className="text-sm font-semibold hidden sm:inline">
                    {t(`${activeApp.code}.app.name`) === "name"
                      ? activeApp.name
                      : t(`${activeApp.code}.app.name`)}
                  </span>
                </div>
              )}
              {config.mode === "topbar" && (
                <HeaderNavigation token={token} />
              )}
            </>
          )}
          <Breadcrumb>
            <BreadcrumbList>
              {/* In topbar mode, skip "Apps" crumb — the header nav handles navigation */}
              {config.mode !== "topbar" && (
                <>
                  <BreadcrumbItem>
                    <button
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                      onClick={navigateToHome}
                    >
                      {t("base.shell.apps")}
                    </button>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                </>
              )}
              {/* In topbar mode, only show menu item when in form view (as clickable back-to-list) */}
              {config.mode === "topbar" ? (
                viewType === "form" && activeMenuItem ? (
                  <>
                    <BreadcrumbItem>
                      <button
                        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                        onClick={navigateToList}
                      >
                        {t(activeMenuItem.name)}
                      </button>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage>
                        {recordId ? recordName || "..." : t("base.view.new")}
                      </BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                ) : null
              ) : (
                <>
                  <BreadcrumbItem>
                    {viewType === "form" && activeMenuItem ? (
                      <button
                        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                        onClick={navigateToList}
                      >
                        {t(activeMenuItem.name)}
                      </button>
                    ) : (
                      <BreadcrumbPage>
                        {activeMenuItem
                          ? t(activeMenuItem.name)
                          : activeApp?.name || activeAppCode}
                      </BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                  {viewType === "form" && (
                    <>
                      <BreadcrumbSeparator />
                      <BreadcrumbItem>
                        <BreadcrumbPage>
                          {recordId ? recordName || "..." : t("base.view.new")}
                        </BreadcrumbPage>
                      </BreadcrumbItem>
                    </>
                  )}
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ms-auto flex items-center gap-1.5">
            {/* Slot: modules can inject header actions */}
            <Slot
              name="slot.header.actions"
              context={{ model: activeMenuItem?.model }}
              slotProps={{ token, activeMenuItem, activeApp }}
              className="flex items-center gap-2"
            />
            {/* Studio Mode — always available */}
            <Button
              variant={studioMode.enabled ? "default" : "ghost"}
              size="icon"
              className={cn("h-8 w-8", studioMode.enabled && "bg-violet-600 hover:bg-violet-500 text-white")}
              title={studioMode.enabled ? "Exit Studio" : "Open Studio"}
              onClick={() => {
                if (!studioMode.enabled) {
                  studioMode.setContext(
                    activeMenuItem?.model || null,
                    null,
                    viewType || "list",
                  );
                }
                studioMode.toggle();
              }}
            >
              <WandSparkles className="h-4 w-4" />
            </Button>
            {devMode.enabled && (
              <Button
                variant={devMode.panelOpen ? "default" : "ghost"}
                size="icon"
                className="h-8 w-8"
                title={t("base.dev.toggle_panel")}
                onClick={() => devMode.setPanelOpen(!devMode.panelOpen)}
              >
                <Code2 className="h-4 w-4" />
              </Button>
            )}
            <NotificationBell token={token} />
          </div>
        </header>
        )}

        <main
          className={cn(
            "flex-1 min-w-0 min-h-0",
            activeMenuItem?.metadata?.fullPage
              ? "overflow-hidden"
              : `overflow-y-auto overflow-x-hidden px-[--page-padding-x] py-4 md:px-[--page-padding-x-md] md:py-5`,
            devMode.enabled &&
              devMode.panelOpen &&
              devMode.position === "bottom" &&
              !activeMenuItem?.metadata?.fullPage &&
              "pb-[360px]",
          )}
        >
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

      {/* Studio Mode — Odoo Studio-style live visual editor overlay */}
      <StudioOverlay />
    </SidebarProvider>
  );
};
