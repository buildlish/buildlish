import { create } from "zustand";
import { modelToEndpoint } from "@/lib/utils";
import { ActionDispatcher } from "@/lib/actions/ActionDispatcher";

export interface AppItem {
  id: string;
  name: string;
  code: string;
  description?: string;
  icon?: string;
  color?: string;
  category?: string;
  module: string;
  sequence: number;
  status: string;
}

export interface MenuItem {
  id: string;
  name: string;
  code: string;
  description?: string;
  icon?: string;
  path?: string;
  type: string;
  sequence: number;
  level: number;
  parentId?: string;
  appId?: string;
  isActive: boolean;
  isVisible: boolean;
  children?: MenuItem[];
  model?: string;
  view_type?: string;
  view_id?: string;
  action_type?: "view" | "url" | "function" | "report" | "wizard";
  url?: string;
  target?: string;
  metadata?: Record<string, any>;
}

interface NavigationState {
  apps: AppItem[];
  menuItems: MenuItem[];
  activeAppCode: string | null;
  activeMenuCode: string | null;
  viewType: string;
  recordId: string | undefined;
  recordName: string | undefined;
  /** Domain injected by smart buttons — consumed once by ViewRenderer then cleared */
  smartDomain: any[] | null;
  /** Search query for menu filtering */
  searchQuery: string;

  setApps: (apps: AppItem[]) => void;
  setMenuItems: (items: MenuItem[]) => void;
  setRecordName: (name: string | undefined) => void;
  setSearchQuery: (query: string) => void;
  navigateToApp: (code: string) => void;
  navigateToHome: () => void;
  navigateToMenu: (code: string) => void;
  navigateToForm: (recordId?: string) => void;
  navigateToList: () => void;
  navigateToRelatedRecord: (relation: string, recordId: string) => void;
  /** Navigate to a model's list view with an optional domain filter (used by smart buttons) */
  navigateToModelList: (model: string, domain?: any[]) => void;
  /** Navigate directly to a specific app and menu in one call */
  navigateToAppMenu: (appCode: string, menuCode: string) => void;
  clearSmartDomain: () => void;
  reset: () => void;
  getActiveApp: () => AppItem | null;
  getActiveMenuItem: () => MenuItem | null;
  getAppMenus: () => MenuItem[];
  initFromHash: () => void;
}

function parseHash(hash: string): {
  appCode: string | null;
  menuCode: string | null;
  viewType: string;
  recordId?: string;
} {
  const path = hash.replace(/^#\/?/, "");
  if (!path) return { appCode: null, menuCode: null, viewType: "list" };

  const parts = path.split("/");
  // Format: #/appCode or #/appCode/menuCode or #/appCode/menuCode/recordId
  const appCode = parts[0] || null;

  if (!parts[1]) return { appCode, menuCode: null, viewType: "list" };

  const menuCode = parts[1];

  if (parts[2] === "new") {
    return { appCode, menuCode, viewType: "form", recordId: undefined };
  }
  if (parts[2]) {
    return { appCode, menuCode, viewType: "form", recordId: parts[2] };
  }
  return { appCode, menuCode, viewType: "list" };
}

function updateHash(
  appCode: string | null,
  menuCode: string | null,
  viewType: string,
  recordId?: string,
) {
  if (!appCode) {
    history.pushState(null, "", window.location.pathname);
    return;
  }
  let hash = `#/${appCode}`;
  if (menuCode) {
    hash += `/${menuCode}`;
    if (viewType === "form") {
      hash += recordId ? `/${recordId}` : "/new";
    }
  }
  history.pushState(null, "", hash);
}

function findMenuItem(items: MenuItem[], code: string): MenuItem | null {
  for (const item of items) {
    if (item.code === code) return item;
    if (item.children) {
      const found = findMenuItem(item.children, code);
      if (found) return found;
    }
  }
  return null;
}

export const useNavigationStore = create<NavigationState>((set, get) => ({
  apps: [],
  menuItems: [],
  activeAppCode: null,
  activeMenuCode: null,
  viewType: "list",
  recordId: undefined,
  recordName: undefined,
  smartDomain: null,
  searchQuery: "",

  setApps: (apps) => set({ apps }),
  setMenuItems: (items) => set({ menuItems: items }),
  setRecordName: (name) => set({ recordName: name }),
  setSearchQuery: (query) => set({ searchQuery: query }),

  navigateToApp: (code) => {
    // Land on the app's first leaf menu so the content area updates to
    // match the rail click. Without this, switching from (say) Discuss
    // to Settings would update the sidebar to Settings menus but leave
    // the previous Discuss view visible in the content area — feels
    // broken even though the navigation state is technically correct.
    //
    // We walk the menu tree depth-first to find the first item that is
    // an actual leaf (no children OR a child node with no further
    // grouping). Items whose `type` is 'group' or 'category' are
    // headers, not destinations — skip them.
    const { apps, menuItems } = get();
    const app = apps.find((a) => a.code === code);
    const appMenus = app ? menuItems.filter((m) => m.appId === app.id) : [];

    // Pick the first menu the ActionDispatcher knows how to handle.
    // That's stricter (and more correct) than "first non-group leaf" —
    // it skips group/category headers AND leaves whose action_type +
    // model are both unset (those would render the "no handler" empty
    // state instead of giving the user something to click).
    //
    // `canDispatch` is a pure predicate (no React side-effects), so
    // statically importing the dispatcher is safe even though this
    // module runs outside the React tree. Vite tree-shakes the actual
    // handler implementations only when something dispatches.
    const findFirstDispatchable = (items: MenuItem[]): MenuItem | null => {
      for (const item of items) {
        if (item.children && item.children.length > 0) {
          const leaf = findFirstDispatchable(item.children);
          if (leaf) return leaf;
        } else if (ActionDispatcher.canDispatch(item)) {
          return item;
        }
      }
      return null;
    };

    const firstLeaf = findFirstDispatchable(appMenus);
    const nextMenuCode = firstLeaf?.code ?? null;
    const nextViewType = firstLeaf?.view_type || "list";

    set({
      activeAppCode: code,
      activeMenuCode: nextMenuCode,
      viewType: nextViewType,
      recordId: undefined,
      recordName: undefined,
      smartDomain: null,
    });
    updateHash(code, nextMenuCode, nextViewType);
  },

  navigateToHome: () => {
    set({
      activeAppCode: null,
      activeMenuCode: null,
      viewType: "list",
      recordId: undefined,
      recordName: undefined,
      smartDomain: null,
    });
    history.pushState(null, "", window.location.pathname);
  },

  navigateToMenu: (code) => {
    const { activeAppCode, menuItems } = get();
    const menuItem = findMenuItem(menuItems, code);
    const defaultViewType = menuItem?.view_type || "list";
    set({
      activeMenuCode: code,
      viewType: defaultViewType,
      recordId: undefined,
      recordName: undefined,
      smartDomain: null,
    });
    updateHash(activeAppCode, code, defaultViewType);
  },

  navigateToForm: (recordId) => {
    const { activeAppCode, activeMenuCode } = get();
    set({ viewType: "form", recordId, recordName: undefined });
    updateHash(activeAppCode, activeMenuCode, "form", recordId);
  },

  navigateToList: () => {
    const { activeAppCode, activeMenuCode } = get();
    set({ viewType: "list", recordId: undefined, recordName: undefined });
    updateHash(activeAppCode, activeMenuCode, "list");
  },

  navigateToRelatedRecord: (relation: string, recordId: string) => {
    const { menuItems, apps } = get();
    const normalizedRelation = relation.toLowerCase();

    // Check if a menu item's model matches the relation table name
    const modelMatches = (model: string): boolean => {
      const tableName = modelToEndpoint(model);
      return tableName === normalizedRelation;
    };

    // Find a menu item whose model matches the relation (table name)
    const findMenu = (
      items: MenuItem[],
    ): { menu: MenuItem; appCode: string } | null => {
      for (const item of items) {
        if (item.model && modelMatches(item.model)) {
          const app = apps.find((a) => a.id === item.appId);
          if (app) return { menu: item, appCode: app.code };
        }
        if (item.children) {
          for (const child of item.children) {
            if (child.model && modelMatches(child.model)) {
              const app = apps.find(
                (a) => a.id === (child.appId || item.appId),
              );
              if (app) return { menu: child, appCode: app.code };
            }
          }
        }
      }
      return null;
    };

    const result = findMenu(menuItems);
    if (result) {
      set({
        activeAppCode: result.appCode,
        activeMenuCode: result.menu.code,
        viewType: "form",
        recordId,
        recordName: undefined,
      });
      updateHash(result.appCode, result.menu.code, "form", recordId);
    }
  },

  navigateToModelList: (model: string, domain?: any[]) => {
    const { menuItems, apps } = get();
    const normalizedModel = model.toLowerCase();

    const modelMatches = (m: string): boolean => {
      return (
        modelToEndpoint(m) === normalizedModel ||
        m.toLowerCase() === normalizedModel
      );
    };

    // Find a menu item whose model matches
    const findMenu = (
      items: MenuItem[],
    ): { menu: MenuItem; appCode: string } | null => {
      for (const item of items) {
        if (item.model && modelMatches(item.model)) {
          const app = apps.find((a) => a.id === item.appId);
          if (app) return { menu: item, appCode: app.code };
        }
        if (item.children) {
          for (const child of item.children) {
            if (child.model && modelMatches(child.model)) {
              const app = apps.find(
                (a) => a.id === (child.appId || item.appId),
              );
              if (app) return { menu: child, appCode: app.code };
            }
          }
        }
      }
      return null;
    };

    const result = findMenu(menuItems);
    if (result) {
      set({
        activeAppCode: result.appCode,
        activeMenuCode: result.menu.code,
        viewType: result.menu.view_type || "list",
        recordId: undefined,
        recordName: undefined,
        smartDomain: domain || null,
      });
      updateHash(
        result.appCode,
        result.menu.code,
        result.menu.view_type || "list",
      );
    }
  },

  navigateToAppMenu: (appCode, menuCode) => {
    set({
      activeAppCode: appCode,
      activeMenuCode: menuCode,
      viewType: "list",
      recordId: undefined,
      recordName: undefined,
      smartDomain: null,
    });
    updateHash(appCode, menuCode, "list");
  },

  clearSmartDomain: () => set({ smartDomain: null }),

  reset: () => {
    set({
      activeAppCode: null,
      activeMenuCode: null,
      viewType: "list",
      recordId: undefined,
      recordName: undefined,
      smartDomain: null,
      searchQuery: "",
    });
    history.replaceState(null, "", window.location.pathname);
  },

  getActiveApp: () => {
    const { apps, activeAppCode } = get();
    if (!activeAppCode) return null;
    return apps.find((a) => a.code === activeAppCode) || null;
  },

  getActiveMenuItem: () => {
    const { menuItems, activeMenuCode } = get();
    if (!activeMenuCode) return null;
    return findMenuItem(menuItems, activeMenuCode);
  },

  getAppMenus: () => {
    const { menuItems, activeAppCode, apps } = get();
    if (!activeAppCode) return [];
    const app = apps.find((a) => a.code === activeAppCode);
    if (!app) return [];
    return menuItems.filter((m) => m.appId === app.id);
  },

  initFromHash: () => {
    const { appCode, menuCode, viewType, recordId } = parseHash(
      window.location.hash,
    );
    set({
      activeAppCode: appCode,
      activeMenuCode: menuCode,
      viewType,
      recordId,
    });
  },
}));

// Browser back/forward support
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    const { appCode, menuCode, viewType, recordId } = parseHash(
      window.location.hash,
    );
    useNavigationStore.setState({
      activeAppCode: appCode,
      activeMenuCode: menuCode,
      viewType,
      recordId,
    });
  });
}
