import React, { useState, useEffect, useMemo } from "react";
import { useNavigationStore, type MenuItem } from "@/stores/navigation";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuBadge,
  SidebarInput,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronRight, Circle, Search } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { useTranslation } from "@/lib/i18n";

interface NavigationProps {
  token: string;
}

function getIcon(iconName?: string): React.ElementType {
  if (!iconName) return Circle;
  const pascalName = iconName
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join("");
  return (LucideIcons as any)[pascalName] || Circle;
}

function filterMenus(
  menus: MenuItem[],
  query: string,
  t: (key: string) => string,
): MenuItem[] {
  if (!query) return menus;

  const lowerQuery = query.toLowerCase();
  const result: MenuItem[] = [];

  for (const menu of menus) {
    const matchesQuery =
      menu.name?.toLowerCase().includes(lowerQuery) ||
      menu.code?.toLowerCase().includes(lowerQuery) ||
      menu.description?.toLowerCase().includes(lowerQuery);

    if (menu.children && menu.children.length > 0) {
      const filteredChildren = filterMenus(menu.children, query, t);
      if (filteredChildren.length > 0 || matchesQuery) {
        result.push({
          ...menu,
          children:
            filteredChildren.length > 0 ? filteredChildren : menu.children,
        });
      }
    } else if (matchesQuery) {
      result.push(menu);
    }
  }

  return result;
}

export const Navigation: React.FC<NavigationProps> = ({ token }) => {
  const { t } = useTranslation();
  const [allMenus, setAllMenus] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const setNavMenuItems = useNavigationStore((s) => s.setMenuItems);
  const activeMenuCode = useNavigationStore((s) => s.activeMenuCode);
  const navigateToMenu = useNavigationStore((s) => s.navigateToMenu);
  const activeAppCode = useNavigationStore((s) => s.activeAppCode);
  const apps = useNavigationStore((s) => s.apps);
  const searchQuery = useNavigationStore((s) => s.searchQuery);
  const setSearchQuery = useNavigationStore((s) => s.setSearchQuery);

  useEffect(() => {
    const fetchMenus = async (retries = 8) => {
      try {
        const domain = JSON.stringify([["is_active", "=", true]]);
        const response = await fetch(
          `/api/v1/menus?limit=500&sort=sequence&domain=${encodeURIComponent(domain)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            credentials: "include",
          },
        );

        if (
          (response.status === 503 || response.status === 404) &&
          retries > 0
        ) {
          setTimeout(() => fetchMenus(retries - 1), 3000);
          return;
        }

        if (response.ok) {
          const data = await response.json();
          const menus = data.data || [];

          const menuMap = new Map<string, MenuItem>();
          const rootMenus: MenuItem[] = [];

          // Helper: FK fields may be expanded to { id, name } by the API — extract raw id
          const fkId = (val: any): string | undefined =>
            typeof val === "object" && val?.id ? val.id : val;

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
              parentId: fkId(menu.parentId || menu.parent_id),
              appId: fkId(menu.appId || menu.app_id),
              isActive: menu.isActive !== false && menu.is_active !== false,
              isVisible:
                menu.isVisible !== false && menu.is_visible !== false,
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
        if (retries > 0) {
          setTimeout(() => fetchMenus(retries - 1), 3000);
          return;
        }
        console.error("Error fetching menus:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMenus();
  }, [token]);

  // Filter menus by active app
  const appMenus = useMemo(() => {
    if (!activeAppCode) return [];
    const app = apps.find((a) => a.code === activeAppCode);
    if (!app) return [];
    return allMenus.filter((m) => m.appId === app.id);
  }, [allMenus, activeAppCode, apps]);

  // Apply search filter
  const query = searchQuery.trim().toLowerCase();
  const filteredMenus = useMemo(
    () => (query ? filterMenus(appMenus, query, t) : appMenus),
    [appMenus, query, t],
  );

  // Auto-navigate to first leaf menu when entering an app
  useEffect(() => {
    if (!activeAppCode || activeMenuCode || loading || appMenus.length === 0)
      return;

    const findFirstLeaf = (items: MenuItem[]): MenuItem | null => {
      for (const item of items) {
        if (!item.isVisible || !item.isActive) continue;
        if (
          item.type === "group" ||
          (item.children && item.children.length > 0)
        ) {
          const children = (item.children || [])
            .slice()
            .sort((a, b) => a.sequence - b.sequence);
          const leaf = findFirstLeaf(children);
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

  // ── Loading skeleton ────────────────────────────────────────────────
  if (loading) {
    return (
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            {[1, 2, 3, 4, 5].map((i) => (
              <SidebarMenuItem key={i}>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  }

  // ── Render helpers ──────────────────────────────────────────────────

  // `compact` is used when this leaf is a direct child of a group
  // section ("Configuration" → "Categories"): keep the icon but render
  // it a step smaller than top-level menu icons so the visual hierarchy
  // matches the structural nesting.
  const renderLeafItem = (item: MenuItem, indent = false, compact = false) => {
    if (!item.isVisible || !item.isActive) return null;
    // Hide leaves with no view/action: a leaf without view_id, view_type, or
    // model has nothing to navigate to — clicking it would be a dead-end.
    // Parent items (with children) bypass this check via renderParentItem /
    // renderGroupSection, so collapsible groups still show.
    const hasTarget = !!(item.view_id || item.view_type || item.model);
    if (!hasTarget) return null;
    const isActive = activeMenuCode === item.code;
    const Icon = getIcon(item.icon);
    const badge = item.metadata?.badge;

    return (
      <SidebarMenuItem key={item.id} data-studio-id={`menu:${item.code}`} data-studio-type="component" data-component-key={`menu.${item.code}`} data-studio-config={JSON.stringify({ name: item.name, code: item.code, icon: item.icon, model: item.model })}>
        {indent ? (
          <SidebarMenuSubButton
            isActive={isActive}
            onClick={() => navigateToMenu(item.code)}
            className="cursor-pointer"
          >
            <span>{t(item.name)}</span>
          </SidebarMenuSubButton>
        ) : (
          <SidebarMenuButton
            tooltip={t(item.name)}
            isActive={isActive}
            onClick={() => navigateToMenu(item.code)}
            className={compact ? "ps-4" : undefined}
          >
            <Icon className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
            <span>{t(item.name)}</span>
          </SidebarMenuButton>
        )}
        {badge != null && <SidebarMenuBadge>{badge}</SidebarMenuBadge>}
      </SidebarMenuItem>
    );
  };

  // A child is renderable if it has its own children (it'll be a parent),
  // OR it has a navigation target (view_id / view_type / model). Anything
  // else is dead weight and shouldn't expand its parent.
  const isChildRenderable = (c: MenuItem): boolean => {
    if (!c.isVisible || !c.isActive) return false;
    const hasOwnRenderableChildren = (c.children || []).some(isChildRenderable);
    if (hasOwnRenderableChildren) return true;
    return !!(c.view_id || c.view_type || c.model);
  };

  const renderParentItem = (item: MenuItem) => {
    if (!item.isVisible || !item.isActive) return null;
    const hasActiveChild = item.children?.some(
      (c) => c.code === activeMenuCode,
    );
    const isActive = activeMenuCode === item.code;
    const Icon = getIcon(item.icon);
    const visibleChildren = (item.children || []).filter(isChildRenderable);
    if (visibleChildren.length === 0) return null;

    // If search is active, force open all collapsibles
    const forceOpen = !!query;

    return (
      <Collapsible
        key={item.id}
        asChild
        defaultOpen={
          isActive || hasActiveChild || item.metadata?.defaultOpen !== false
        }
        open={forceOpen || undefined}
      >
        <SidebarMenuItem data-studio-id={`menu:${item.code}`} data-studio-type="component" data-component-key={`menu.${item.code}`} data-studio-config={JSON.stringify({ name: item.name, code: item.code, icon: item.icon })}>
          <CollapsibleTrigger asChild>
            <SidebarMenuButton tooltip={t(item.name)} isActive={isActive}>
              <Icon className="h-4 w-4" />
              <span>{t(item.name)}</span>
              <ChevronRight className="ms-auto h-4 w-4 shrink-0 transition-transform duration-200 rtl:rotate-180 group-data-[state=open]/collapsible:rotate-90" />
            </SidebarMenuButton>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <SidebarMenuSub>
              {visibleChildren.map((child) => {
                // Recursive: any child that has its own children re-enters
                // renderParentItem, so menu trees can be arbitrarily deep.
                if (child.children && child.children.length > 0) {
                  return renderParentItem(child);
                }
                // `renderLeafItem` returns a <SidebarMenuItem>, which IS
                // an <li>. Wrapping it in <SidebarMenuSubItem> (also <li>)
                // creates the nested-<li> hydration error. The leaf's
                // own <li> is the only one needed inside <SidebarMenuSub>
                // (which renders a <ul>).
                return renderLeafItem(child, true);
              })}
            </SidebarMenuSub>
          </CollapsibleContent>
        </SidebarMenuItem>
      </Collapsible>
    );
  };

  const renderGroupSection = (item: MenuItem) => {
    if (!item.isVisible || !item.isActive) return null;
    const hasActiveChild = item.children?.some(
      (c) => c.code === activeMenuCode,
    );
    const isActive = activeMenuCode === item.code;
    const visibleChildren = (item.children || []).filter(isChildRenderable);
    if (visibleChildren.length === 0) return null;
    const forceOpen = !!query;
    // Show the parent's icon next to the group label when the menu
    // definition declares one. Without this, top-level groups like
    // "Invoicing" rendered as text-only headers.
    const GroupIcon = item.icon ? getIcon(item.icon) : null;

    return (
      <Collapsible
        key={item.id}
        defaultOpen={
          isActive || hasActiveChild || item.metadata?.defaultOpen !== false
        }
        open={forceOpen || undefined}
        className="group/collapsible"
      >
        <SidebarGroup className="p-0 py-0">
          <SidebarGroupLabel asChild>
            <CollapsibleTrigger className="px-2 flex items-center gap-2">
              {GroupIcon && <GroupIcon className="h-4 w-4 shrink-0" />}
              <span className="truncate">{t(item.name)}</span>
              <ChevronRight className="ms-auto h-4 w-4 transition-transform duration-200 rtl:rotate-180 group-data-[state=open]/collapsible:rotate-90" />
            </CollapsibleTrigger>
          </SidebarGroupLabel>
          <CollapsibleContent>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleChildren.map((child) => {
                  if (child.children && child.children.length > 0) {
                    return renderParentItem(child);
                  }
                  // Group → leaf: render compact so the icon visually
                  // recedes relative to the group header.
                  return renderLeafItem(child, false, true);
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </CollapsibleContent>
        </SidebarGroup>
      </Collapsible>
    );
  };

  // ── Main render ─────────────────────────────────────────────────────
  return (
    <>
      {/* Search */}
      <SidebarGroup className="py-0">
        <SidebarGroupContent>
          <div className="relative">
            <Search className="pointer-events-none absolute start-2 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-foreground/50" />
            <SidebarInput
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setSearchQuery(e.target.value)
              }
              placeholder={t("base.search.search_menu") || "Search menu..."}
              className="ps-8"
            />
          </div>
        </SidebarGroupContent>
      </SidebarGroup>

      <SidebarSeparator />

      {/* Menu items */}
      {filteredMenus.length === 0 && !loading && (
        <SidebarGroup>
          <SidebarGroupContent>
            <p className="px-2 py-4 text-xs text-sidebar-foreground/50 text-center">
              {query
                ? t("base.search.no_results") || "No menu items found"
                : t("base.shell.select_menu") || "No menu items"}
            </p>
          </SidebarGroupContent>
        </SidebarGroup>
      )}

      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            {filteredMenus.map((item) => {
              if (!item.isVisible || !item.isActive) return null;

              // Group type → labeled collapsible section
              if (
                item.type === "group" &&
                item.children &&
                item.children.length > 0
              ) {
                return renderGroupSection(item);
              }

              // Parent with children → collapsible menu item
              if (item.children && item.children.length > 0) {
                return renderParentItem(item);
              }

              // Leaf item
              return renderLeafItem(item);
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </>
  );
};
