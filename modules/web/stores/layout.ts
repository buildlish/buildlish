import { create } from "zustand";
import { persist } from "zustand/middleware";

// ============================================
// LAYOUT CONFIGURATION
// ============================================

export type LayoutMode = "sidebar" | "topbar" | "fullscreen" | "minimal";

export interface LayoutConfig {
  mode: LayoutMode;
  sidebar: {
    width: string;
    collapsed: boolean;
    position: "left" | "right";
    collapsible: boolean;
  };
  header: {
    height: string;
    visible: boolean;
    sticky: boolean;
  };
  content: {
    padding: string;
    fullWidth: boolean;
  };
  footer: {
    visible: boolean;
    height: string;
  };
  theme?: {
    primaryColor: string;
    accentColor: string;
    borderRadius: string;
  };
}

export interface HeaderItem {
  id: string;
  type:
    | "logo"
    | "menu"
    | "search"
    | "breadcrumbs"
    | "actions"
    | "notifications"
    | "user"
    | "navigation"
    | "custom";
  component?: string;
  props?: Record<string, any>;
  order: number;
  visible: boolean;
}

export interface SidebarItem {
  id: string;
  type: "app-launcher" | "navigation" | "quick-actions" | "footer" | "custom";
  component?: string;
  props?: Record<string, any>;
  order: number;
  visible: boolean;
}

export interface LayoutState {
  config: LayoutConfig;
  headerItems: HeaderItem[];
  sidebarItems: SidebarItem[];

  // Layout mode
  setMode: (mode: LayoutMode) => void;
  toggleSidebar: () => void;
  toggleSidebarCollapse: () => void;

  // Config updates
  updateConfig: (config: Partial<LayoutConfig>) => void;
  updateSidebarConfig: (config: Partial<LayoutConfig["sidebar"]>) => void;
  updateHeaderConfig: (config: Partial<LayoutConfig["header"]>) => void;
  updateContentConfig: (config: Partial<LayoutConfig["content"]>) => void;
  updateThemeConfig: (config: Partial<LayoutConfig["theme"]>) => void;

  // Header items
  setHeaderItems: (items: HeaderItem[]) => void;
  toggleHeaderItem: (id: string) => void;
  reorderHeaderItems: (items: HeaderItem[]) => void;

  // Sidebar items
  setSidebarItems: (items: SidebarItem[]) => void;
  toggleSidebarItem: (id: string) => void;
  reorderSidebarItems: (items: SidebarItem[]) => void;

  // Presets
  applyPreset: (preset: LayoutMode) => void;
  resetToDefault: () => void;
}

const defaultConfig: LayoutConfig = {
  mode: "sidebar",
  sidebar: {
    width: "14rem",
    collapsed: false,
    position: "left",
    collapsible: true,
  },
  header: {
    height: "3rem",
    visible: true,
    sticky: true,
  },
  content: {
    padding: "1rem",
    fullWidth: false,
  },
  footer: {
    visible: false,
    height: "2rem",
  },
  theme: {
    primaryColor: "207 98% 49%",
    accentColor: "207 98% 49%",
    borderRadius: "0.5rem",
  },
};

const defaultHeaderItems: HeaderItem[] = [
  { id: "menu", type: "menu", order: 0, visible: true },
  { id: "breadcrumbs", type: "breadcrumbs", order: 1, visible: true },
  { id: "search", type: "search", order: 2, visible: true },
  { id: "actions", type: "actions", order: 3, visible: true },
  { id: "notifications", type: "notifications", order: 4, visible: true },
  { id: "user", type: "user", order: 5, visible: true },
];

const defaultSidebarItems: SidebarItem[] = [
  { id: "app-launcher", type: "app-launcher", order: 0, visible: true },
  { id: "navigation", type: "navigation", order: 1, visible: true },
  { id: "quick-actions", type: "quick-actions", order: 2, visible: true },
  { id: "footer", type: "footer", order: 3, visible: true },
];

const topbarHeaderItems: HeaderItem[] = [
  { id: "logo", type: "logo", order: 0, visible: true },
  { id: "navigation", type: "navigation", order: 1, visible: true },
  { id: "search", type: "search", order: 2, visible: true },
  { id: "actions", type: "actions", order: 3, visible: true },
  { id: "notifications", type: "notifications", order: 4, visible: true },
  { id: "user", type: "user", order: 5, visible: true },
];

const topbarSidebarItems: SidebarItem[] = [];

const minimalHeaderItems: HeaderItem[] = [
  { id: "breadcrumbs", type: "breadcrumbs", order: 0, visible: true },
  { id: "search", type: "search", order: 1, visible: true },
  { id: "user", type: "user", order: 2, visible: true },
];

const minimalSidebarItems: SidebarItem[] = [
  { id: "navigation", type: "navigation", order: 0, visible: true },
];

const presets: Record<LayoutMode, Partial<LayoutState>> = {
  sidebar: {
    config: {
      mode: "sidebar",
      sidebar: {
        width: "14rem",
        collapsed: false,
        position: "left",
        collapsible: true,
      },
      header: { height: "3rem", visible: true, sticky: true },
      content: { padding: "1rem", fullWidth: false },
      footer: { visible: false, height: "2rem" },
    },
    headerItems: defaultHeaderItems,
    sidebarItems: defaultSidebarItems,
  },
  topbar: {
    config: {
      mode: "topbar",
      sidebar: {
        width: "0rem",
        collapsed: true,
        position: "left",
        collapsible: false,
      },
      header: { height: "3.5rem", visible: true, sticky: true },
      content: { padding: "1rem", fullWidth: false },
      footer: { visible: false, height: "2rem" },
    },
    headerItems: topbarHeaderItems,
    sidebarItems: topbarSidebarItems,
  },
  fullscreen: {
    config: {
      mode: "fullscreen",
      sidebar: {
        width: "0rem",
        collapsed: true,
        position: "left",
        collapsible: false,
      },
      header: { height: "0rem", visible: false, sticky: false },
      content: { padding: "0", fullWidth: true },
      footer: { visible: false, height: "0rem" },
    },
    headerItems: minimalHeaderItems,
    sidebarItems: minimalSidebarItems,
  },
  minimal: {
    config: {
      mode: "minimal",
      sidebar: {
        width: "3rem",
        collapsed: false,
        position: "left",
        collapsible: true,
      },
      header: { height: "3rem", visible: true, sticky: true },
      content: { padding: "1rem", fullWidth: false },
      footer: { visible: false, height: "2rem" },
    },
    headerItems: minimalHeaderItems,
    sidebarItems: minimalSidebarItems,
  },
};

export const useLayoutStore = create<LayoutState>()(
  persist(
    (set, get) => ({
      config: defaultConfig,
      headerItems: defaultHeaderItems,
      sidebarItems: defaultSidebarItems,

      setMode: (mode) => {
        const preset = presets[mode];
        set({
          config: { ...get().config, ...preset.config, mode },
          headerItems: preset.headerItems || defaultHeaderItems,
          sidebarItems: preset.sidebarItems || defaultSidebarItems,
        });
      },

      toggleSidebar: () => {
        set({
          config: {
            ...get().config,
            sidebar: {
              ...get().config.sidebar,
              width: get().config.sidebar.width === "0rem" ? "14rem" : "0rem",
            },
          },
        });
      },

      toggleSidebarCollapse: () => {
        set({
          config: {
            ...get().config,
            sidebar: {
              ...get().config.sidebar,
              collapsed: !get().config.sidebar.collapsed,
            },
          },
        });
      },

      updateConfig: (config) => {
        set({ config: { ...get().config, ...config } });
      },

      updateSidebarConfig: (sidebar) => {
        set({
          config: {
            ...get().config,
            sidebar: { ...get().config.sidebar, ...sidebar },
          },
        });
      },

      updateHeaderConfig: (header) => {
        set({
          config: {
            ...get().config,
            header: { ...get().config.header, ...header },
          },
        });
      },

      updateContentConfig: (content) => {
        set({
          config: {
            ...get().config,
            content: { ...get().config.content, ...content },
          },
        });
      },

      updateThemeConfig: (theme) => {
        set({
          config: {
            ...get().config,
            theme: {
              primaryColor: "207 98% 49%",
              accentColor: "207 98% 49%",
              borderRadius: "0.5rem",
              ...get().config.theme,
              ...theme,
            },
          },
        });
      },

      setHeaderItems: (items) => set({ headerItems: items }),

      toggleHeaderItem: (id) => {
        set({
          headerItems: get().headerItems.map((item) =>
            item.id === id ? { ...item, visible: !item.visible } : item,
          ),
        });
      },

      reorderHeaderItems: (items) => set({ headerItems: items }),

      setSidebarItems: (items) => set({ sidebarItems: items }),

      toggleSidebarItem: (id) => {
        set({
          sidebarItems: get().sidebarItems.map((item) =>
            item.id === id ? { ...item, visible: !item.visible } : item,
          ),
        });
      },

      reorderSidebarItems: (items) => set({ sidebarItems: items }),

      applyPreset: (preset) => {
        const p = presets[preset];
        set({
          config: { ...defaultConfig, ...p.config, mode: preset },
          headerItems: p.headerItems || defaultHeaderItems,
          sidebarItems: p.sidebarItems || defaultSidebarItems,
        });
      },

      resetToDefault: () => {
        set({
          config: defaultConfig,
          headerItems: defaultHeaderItems,
          sidebarItems: defaultSidebarItems,
        });
      },
    }),
    {
      name: "buildlish-layout",
    },
  ),
);

// ============================================
// LAYOUT PRESETS FOR QUICK ACCESS
// ============================================

export const layoutPresets = [
  {
    id: "sidebar",
    name: "Classic Sidebar",
    description: "Traditional sidebar navigation",
    icon: "PanelLeft",
    mode: "sidebar" as LayoutMode,
  },
  {
    id: "topbar",
    name: "Topbar Navigation",
    description: "Clean top navigation bar",
    icon: "Menu",
    mode: "topbar" as LayoutMode,
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Icon-only sidebar",
    icon: "PanelLeftClose",
    mode: "minimal" as LayoutMode,
  },
];
