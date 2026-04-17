import React, { useState, useEffect, useMemo } from "react";
import { useNavigationStore, type MenuItem } from "@/stores/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { ChevronDown, Menu } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";

function getIcon(iconName?: string): React.ElementType {
  if (!iconName) return LucideIcons.Circle;
  const pascalName = iconName
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join("");
  return (LucideIcons as any)[pascalName] || LucideIcons.Circle;
}

/**
 * Horizontal navigation for topbar layout mode.
 * Renders top-level menus as buttons, children as dropdowns.
 */
export const HeaderNavigation: React.FC<{ token: string }> = ({ token }) => {
  const { t } = useTranslation();
  const [allMenus, setAllMenus] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const setNavMenuItems = useNavigationStore((s) => s.setMenuItems);
  const activeMenuCode = useNavigationStore((s) => s.activeMenuCode);
  const navigateToMenu = useNavigationStore((s) => s.navigateToMenu);
  const activeAppCode = useNavigationStore((s) => s.activeAppCode);
  const apps = useNavigationStore((s) => s.apps);

  useEffect(() => {
    const fetchMenus = async () => {
      try {
        const domain = JSON.stringify([["is_active", "=", true]]);
        const response = await fetch(`/api/v1/menus?limit=500&sort=sequence&domain=${encodeURIComponent(domain)}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          credentials: "include",
        });
        if (response.ok) {
          const data = await response.json();
          const menus = data.data || [];
          const menuMap = new Map<string, MenuItem>();
          const rootMenus: MenuItem[] = [];

          menus.forEach((menu: any) => {
            const item: MenuItem = {
              id: menu.id,
              name: menu.name,
              code: menu.code,
              description: menu.description,
              icon: menu.icon,
              path: menu.path || `/${menu.code}`,
              type: menu.type || "menu",
              sequence: menu.sequence || 0,
              level: menu.level || 0,
              parentId: ((v: any) => typeof v === 'object' && v?.id ? v.id : v)(menu.parentId || menu.parent_id),
              appId: ((v: any) => typeof v === 'object' && v?.id ? v.id : v)(menu.appId || menu.app_id),
              isActive: menu.isActive !== false && menu.is_active !== false,
              isVisible: menu.isVisible !== false && menu.is_visible !== false,
              model: menu.model,
              view_type: menu.view_type,
              view_id: menu.view_id,
              metadata: menu.metadata,
              children: [],
            };
            menuMap.set(item.id, item);
          });

          menuMap.forEach((item) => {
            if (item.parentId) {
              const parent = menuMap.get(item.parentId);
              if (parent) {
                parent.children = parent.children || [];
                parent.children.push(item);
                parent.children.sort((a, b) => a.sequence - b.sequence);
              }
            } else {
              rootMenus.push(item);
            }
          });

          rootMenus.sort((a, b) => a.sequence - b.sequence);
          setAllMenus(rootMenus);
          setNavMenuItems(rootMenus);
        }
      } catch (error) {
        console.error("Error fetching menus:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMenus();
  }, [token]);

  const appMenus = useMemo(() => {
    if (!activeAppCode) return [];
    const app = apps.find((a) => a.code === activeAppCode);
    if (!app) return [];
    return allMenus.filter((m) => m.appId === app.id);
  }, [allMenus, activeAppCode, apps]);

  // Auto-navigate to first leaf
  useEffect(() => {
    if (!activeAppCode || activeMenuCode || loading || appMenus.length === 0)
      return;

    const findFirstLeaf = (items: MenuItem[]): MenuItem | null => {
      for (const item of items) {
        if (!item.isVisible || !item.isActive) continue;
        if (item.children && item.children.length > 0) {
          const leaf = findFirstLeaf(item.children);
          if (leaf) return leaf;
        } else {
          return item;
        }
      }
      return null;
    };

    const firstItem = findFirstLeaf(appMenus);
    if (firstItem) navigateToMenu(firstItem.code);
  }, [activeAppCode, activeMenuCode, loading, appMenus.length]);

  if (loading || appMenus.length === 0) return null;

  const renderDropdownChildren = (children: MenuItem[]) => {
    const visible = children.filter((c) => c.isVisible && c.isActive);
    return visible.map((child) => {
      if (child.children && child.children.length > 0) {
        return (
          <DropdownMenuSub key={child.id}>
            <DropdownMenuSubTrigger>
              {t(child.name)}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {renderDropdownChildren(child.children)}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        );
      }
      return (
        <DropdownMenuItem
          key={child.id}
          onClick={() => navigateToMenu(child.code)}
          className={cn(
            activeMenuCode === child.code && "bg-accent font-medium",
          )}
        >
          {t(child.name)}
        </DropdownMenuItem>
      );
    });
  };

  return (
    <nav className="flex items-center gap-1">
      {appMenus
        .filter((item) => item.isVisible && item.isActive)
        .map((item) => {
          const hasChildren = item.children && item.children.length > 0;
          const isActive =
            activeMenuCode === item.code ||
            item.children?.some((c) => c.code === activeMenuCode);

          if (!hasChildren) {
            return (
              <Button
                key={item.id}
                variant="ghost"
                size="sm"
                className={cn(
                  "h-8 text-sm",
                  isActive && "bg-accent font-medium",
                )}
                onClick={() => navigateToMenu(item.code)}
              >
                {t(item.name)}
              </Button>
            );
          }

          return (
            <DropdownMenu key={item.id}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "h-8 text-sm gap-1",
                    isActive && "bg-accent font-medium",
                  )}
                >
                  {t(item.name)}
                  <ChevronDown className="h-3 w-3 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {renderDropdownChildren(item.children!)}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        })}
    </nav>
  );
};

/**
 * Floating menu button for fullscreen layout mode.
 * Opens a Sheet (slide-over panel) with full navigation.
 */
export const FloatingNavTrigger: React.FC<{ token: string }> = ({ token }) => {
  const { t } = useTranslation();
  const [allMenus, setAllMenus] = useState<MenuItem[]>([]);
  const [open, setOpen] = useState(false);
  const activeMenuCode = useNavigationStore((s) => s.activeMenuCode);
  const navigateToMenu = useNavigationStore((s) => s.navigateToMenu);
  const navigateToHome = useNavigationStore((s) => s.navigateToHome);
  const activeAppCode = useNavigationStore((s) => s.activeAppCode);
  const apps = useNavigationStore((s) => s.apps);
  const activeApp = useNavigationStore((s) => s.getActiveApp)();

  useEffect(() => {
    const fetchMenus = async () => {
      try {
        const domain = JSON.stringify([["is_active", "=", true]]);
        const response = await fetch(`/api/v1/menus?limit=500&sort=sequence&domain=${encodeURIComponent(domain)}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          credentials: "include",
        });
        if (response.ok) {
          const data = await response.json();
          const menus = data.data || [];
          const menuMap = new Map<string, MenuItem>();
          const rootMenus: MenuItem[] = [];

          menus.forEach((menu: any) => {
            const item: MenuItem = {
              id: menu.id,
              name: menu.name,
              code: menu.code,
              description: menu.description,
              icon: menu.icon,
              path: menu.path || `/${menu.code}`,
              type: menu.type || "menu",
              sequence: menu.sequence || 0,
              level: menu.level || 0,
              parentId: ((v: any) => typeof v === 'object' && v?.id ? v.id : v)(menu.parentId || menu.parent_id),
              appId: ((v: any) => typeof v === 'object' && v?.id ? v.id : v)(menu.appId || menu.app_id),
              isActive: menu.isActive !== false && menu.is_active !== false,
              isVisible: menu.isVisible !== false && menu.is_visible !== false,
              model: menu.model,
              view_type: menu.view_type,
              view_id: menu.view_id,
              metadata: menu.metadata,
              children: [],
            };
            menuMap.set(item.id, item);
          });

          menuMap.forEach((item) => {
            if (item.parentId) {
              const parent = menuMap.get(item.parentId);
              if (parent) {
                parent.children = parent.children || [];
                parent.children.push(item);
                parent.children.sort((a, b) => a.sequence - b.sequence);
              }
            } else {
              rootMenus.push(item);
            }
          });

          rootMenus.sort((a, b) => a.sequence - b.sequence);
          setAllMenus(rootMenus);
        }
      } catch (error) {
        console.error("Error fetching menus:", error);
      }
    };

    fetchMenus();
  }, [token]);

  const appMenus = useMemo(() => {
    if (!activeAppCode) return [];
    const app = apps.find((a) => a.code === activeAppCode);
    if (!app) return [];
    return allMenus.filter((m) => m.appId === app.id);
  }, [allMenus, activeAppCode, apps]);

  const renderMenuItem = (item: MenuItem, depth = 0) => {
    if (!item.isVisible || !item.isActive) return null;
    const isActive = activeMenuCode === item.code;
    const Icon = getIcon(item.icon);
    const hasChildren = item.children && item.children.length > 0;

    return (
      <div key={item.id}>
        <button
          onClick={() => {
            if (!hasChildren) {
              navigateToMenu(item.code);
              setOpen(false);
            }
          }}
          className={cn(
            "w-full flex items-center gap-2 px-3 py-2 text-sm rounded-md transition-colors",
            depth > 0 && "ps-6",
            depth > 1 && "ps-10",
            isActive
              ? "bg-primary text-primary-foreground"
              : "hover:bg-accent",
            hasChildren && "font-medium text-muted-foreground cursor-default",
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span>{t(item.name)}</span>
        </button>
        {hasChildren &&
          item.children!
            .filter((c) => c.isVisible && c.isActive)
            .map((child) => renderMenuItem(child, depth + 1))}
      </div>
    );
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="fixed bottom-4 start-4 z-toast h-12 w-12 rounded-full shadow-lg"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="px-4 py-3 border-b">
          <SheetTitle className="text-sm flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2"
              onClick={() => {
                navigateToHome();
                setOpen(false);
              }}
            >
              {t("base.shell.back_to_apps")}
            </Button>
            {activeApp && (
              <span className="text-muted-foreground">{activeApp.name}</span>
            )}
          </SheetTitle>
        </SheetHeader>
        <ScrollArea className="h-[calc(100vh-3.5rem)]">
          <div className="p-2 space-y-0.5">
            {appMenus.map((item) => renderMenuItem(item))}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};
