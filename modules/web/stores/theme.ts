import { create } from "zustand";
import { persist } from "zustand/middleware";
import { brandThemesList } from "./brandThemes";

export type Theme = "light" | "dark" | "system";

export interface ThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  success: string;
  successForeground: string;
  warning: string;
  warningForeground: string;
  info: string;
  infoForeground: string;
  border: string;
  input: string;
  ring: string;
}

export interface ThemeSidebar {
  background: string;
  foreground: string;
  primary: string;
  primaryForeground: string;
  accent: string;
  accentForeground: string;
  border: string;
  ring: string;
}

export interface ThemeChart {
  1: string;
  2: string;
  3: string;
  4: string;
  5: string;
}

export interface ThemeTypography {
  fontFamily: string;
  headingFont?: string;
  monoFont?: string;
  textXs: string;
  textSm: string;
  textBase: string;
  textLg: string;
  textXl: string;
  text2xl: string;
  text3xl: string;
}

export interface ThemeSpacing {
  radius: string;
  headerHeight: string;
  sidebarWidth: string;
}

export interface ThemeShadows {
  xs: string;
  sm: string;
  md: string;
  lg: string;
}

export interface ThemeTransitions {
  easeOut: string;
  easeSpring: string;
  durationFast: string;
  durationNormal: string;
  durationSlow: string;
}

export interface FullTheme {
  id?: string;
  name: string;
  isDefault: boolean;
  theme: Theme;
  colors: ThemeColors;
  sidebar: ThemeSidebar;
  chart: ThemeChart;
  typography: ThemeTypography;
  spacing: ThemeSpacing;
  shadows: ThemeShadows;
  transitions: ThemeTransitions;
  customCss?: string;
}

const defaultLightColors: ThemeColors = {
  background: "0 0% 97.5%",
  foreground: "0 0% 9%",
  card: "0 0% 100%",
  cardForeground: "0 0% 9%",
  popover: "0 0% 100%",
  popoverForeground: "0 0% 9%",
  primary: "271 76% 40%",
  primaryForeground: "0 0% 100%",
  secondary: "0 0% 96%",
  secondaryForeground: "0 0% 9%",
  muted: "0 0% 96%",
  mutedForeground: "0 0% 45%",
  accent: "0 0% 96%",
  accentForeground: "0 0% 9%",
  destructive: "0 76% 55%",
  destructiveForeground: "0 0% 100%",
  success: "153 53% 45%",
  successForeground: "0 0% 100%",
  warning: "38 92% 50%",
  warningForeground: "0 0% 100%",
  info: "271 76% 40%",
  infoForeground: "0 0% 100%",
  border: "0 0% 89%",
  input: "0 0% 89%",
  ring: "271 76% 40%",
};

const defaultDarkColors: ThemeColors = {
  background: "0 0% 6%",
  foreground: "0 0% 94%",
  card: "0 0% 11%",
  cardForeground: "0 0% 94%",
  popover: "0 0% 11%",
  popoverForeground: "0 0% 94%",
  primary: "271 76% 53%",
  primaryForeground: "0 0% 98%",
  secondary: "0 0% 15%",
  secondaryForeground: "0 0% 94%",
  muted: "0 0% 15%",
  mutedForeground: "0 0% 55%",
  accent: "0 0% 15%",
  accentForeground: "0 0% 94%",
  destructive: "0 62.8% 30.6%",
  destructiveForeground: "0 0% 98%",
  success: "153 53% 33%",
  successForeground: "0 0% 98%",
  warning: "38 92% 40%",
  warningForeground: "0 0% 98%",
  info: "271 76% 53%",
  infoForeground: "0 0% 98%",
  border: "0 0% 18%",
  input: "0 0% 18%",
  ring: "271 76% 40%",
};

const defaultSidebar: ThemeSidebar = {
  background: "0 0% 100%",
  foreground: "0 0% 22%",
  primary: "271 76% 40%",
  primaryForeground: "0 0% 100%",
  accent: "0 0% 93%",
  accentForeground: "0 0% 9%",
  border: "0 0% 91%",
  ring: "271 76% 40%",
};

const defaultDarkSidebar: ThemeSidebar = {
  background: "0 0% 6%",
  foreground: "0 0% 94%",
  primary: "271 76% 53%",
  primaryForeground: "0 0% 100%",
  accent: "0 0% 12%",
  accentForeground: "0 0% 94%",
  border: "0 0% 16%",
  ring: "271 76% 53%",
};

const defaultChart: ThemeChart = {
  1: "12 76% 61%",
  2: "173 58% 39%",
  3: "197 37% 24%",
  4: "43 74% 66%",
  5: "27 87% 67%",
};

const defaultDarkChart: ThemeChart = {
  1: "220 70% 50%",
  2: "160 60% 45%",
  3: "30 80% 55%",
  4: "280 65% 60%",
  5: "340 75% 55%",
};

const defaultTypography: ThemeTypography = {
  fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif',
  headingFont: '"Inter", ui-sans-serif, system-ui, sans-serif',
  monoFont: '"JetBrains Mono", ui-monospace, monospace',
  textXs: "0.75rem",
  textSm: "0.875rem",
  textBase: "1rem",
  textLg: "1.125rem",
  textXl: "1.25rem",
  text2xl: "1.5rem",
  text3xl: "1.875rem",
};

const defaultSpacing: ThemeSpacing = {
  radius: "0.5rem",
  headerHeight: "3rem",
  sidebarWidth: "14rem",
};

const defaultShadows: ThemeShadows = {
  xs: "0 0.5px 0 0 rgba(0,0,0,0.04), 0 0 0 1px rgba(0,0,0,0.06), 0 2px 4px 0 rgba(0,0,0,0.04)",
  sm: "0 0.5px 0 0 rgba(0,0,0,0.04), 0 0 0 1px rgba(0,0,0,0.06), 0 2px 4px 0 rgba(0,0,0,0.04), 0 4px 8px -2px rgba(0,0,0,0.06)",
  md: "0 0 0 1px rgba(0,0,0,0.06), 0 4px 6px -1px rgba(0,0,0,0.08), 0 8px 16px -4px rgba(0,0,0,0.08)",
  lg: "0 0 0 1px rgba(0,0,0,0.06), 0 8px 16px -2px rgba(0,0,0,0.1), 0 20px 40px -8px rgba(0,0,0,0.1)",
};

const defaultTransitions: ThemeTransitions = {
  easeOut: "cubic-bezier(0.4, 0, 0.2, 1)",
  easeSpring: "cubic-bezier(0.22, 1, 0.36, 1)",
  durationFast: "150ms",
  durationNormal: "200ms",
  durationSlow: "300ms",
};

const defaultLightTheme: FullTheme = {
  name: "Default Light",
  isDefault: true,
  theme: "light",
  colors: defaultLightColors,
  sidebar: defaultSidebar,
  chart: defaultChart,
  typography: defaultTypography,
  spacing: defaultSpacing,
  shadows: defaultShadows,
  transitions: defaultTransitions,
};

const defaultDarkTheme: FullTheme = {
  name: "Default Dark",
  isDefault: false,
  theme: "dark",
  colors: defaultDarkColors,
  sidebar: defaultDarkSidebar,
  chart: defaultDarkChart,
  typography: defaultTypography,
  spacing: defaultSpacing,
  shadows: defaultShadows,
  transitions: defaultTransitions,
};

export const presetThemes: FullTheme[] = [
  defaultLightTheme,
  defaultDarkTheme,
  // Brand-grade design systems (Linear, Stripe, Vercel, Notion, Apple, Cursor, Arc, Enterprise)
  ...brandThemesList,
  // Color-variation themes (Ocean, Forest, Sunset, Royal, Rose, Midnight)
  {
    name: "Ocean",
    isDefault: false,
    theme: "light",
    colors: {
      ...defaultLightColors,
      primary: "200 98% 45%",
      primaryForeground: "0 0% 100%",
    },
    sidebar: {
      ...defaultSidebar,
      primary: "200 98% 45%",
      primaryForeground: "0 0% 100%",
      background: "200 30% 97%",
    },
    chart: {
      1: "200 70% 50%",
      2: "180 60% 45%",
      3: "160 80% 35%",
      4: "220 70% 55%",
      5: "190 75% 60%",
    },
    typography: defaultTypography,
    spacing: defaultSpacing,
    shadows: defaultShadows,
    transitions: defaultTransitions,
  },
  {
    name: "Forest",
    isDefault: false,
    theme: "light",
    colors: {
      ...defaultLightColors,
      primary: "142 76% 36%",
      primaryForeground: "0 0% 100%",
    },
    sidebar: {
      ...defaultSidebar,
      primary: "142 76% 36%",
      primaryForeground: "0 0% 100%",
      background: "142 20% 96%",
    },
    chart: {
      1: "142 60% 40%",
      2: "120 50% 45%",
      3: "100 55% 35%",
      4: "160 50% 50%",
      5: "80 60% 45%",
    },
    typography: defaultTypography,
    spacing: defaultSpacing,
    shadows: defaultShadows,
    transitions: defaultTransitions,
  },
  {
    name: "Sunset",
    isDefault: false,
    theme: "light",
    colors: {
      ...defaultLightColors,
      primary: "24.6 95% 53.1%",
      primaryForeground: "0 0% 100%",
    },
    sidebar: {
      ...defaultSidebar,
      primary: "24.6 95% 53.1%",
      primaryForeground: "0 0% 100%",
      background: "24 20% 97%",
    },
    chart: {
      1: "24 80% 55%",
      2: "30 90% 50%",
      3: "45 85% 55%",
      4: "15 75% 50%",
      5: "0 70% 55%",
    },
    typography: defaultTypography,
    spacing: defaultSpacing,
    shadows: defaultShadows,
    transitions: defaultTransitions,
  },
  {
    name: "Royal",
    isDefault: false,
    theme: "light",
    colors: {
      ...defaultLightColors,
      primary: "263 70% 50%",
      primaryForeground: "0 0% 100%",
    },
    sidebar: {
      ...defaultSidebar,
      primary: "263 70% 50%",
      primaryForeground: "0 0% 100%",
      background: "263 20% 97%",
    },
    chart: {
      1: "263 60% 55%",
      2: "280 50% 50%",
      3: "300 55% 45%",
      4: "250 60% 55%",
      5: "270 65% 60%",
    },
    typography: defaultTypography,
    spacing: defaultSpacing,
    shadows: defaultShadows,
    transitions: defaultTransitions,
  },
  {
    name: "Rose",
    isDefault: false,
    theme: "light",
    colors: {
      ...defaultLightColors,
      primary: "346.8 77.2% 49.8%",
      primaryForeground: "0 0% 100%",
    },
    sidebar: {
      ...defaultSidebar,
      primary: "346.8 77.2% 49.8%",
      primaryForeground: "0 0% 100%",
      background: "347 15% 97%",
    },
    chart: {
      1: "347 70% 55%",
      2: "340 60% 50%",
      3: "355 55% 45%",
      4: "330 65% 55%",
      5: "0 70% 50%",
    },
    typography: defaultTypography,
    spacing: defaultSpacing,
    shadows: defaultShadows,
    transitions: defaultTransitions,
  },
  {
    name: "Midnight",
    isDefault: false,
    theme: "dark",
    colors: {
      ...defaultDarkColors,
      primary: "220 90% 55%",
      primaryForeground: "0 0% 100%",
    },
    sidebar: {
      ...defaultDarkSidebar,
      primary: "220 90% 55%",
      primaryForeground: "0 0% 100%",
    },
    chart: {
      1: "220 70% 50%",
      2: "200 60% 45%",
      3: "240 50% 40%",
      4: "260 65% 55%",
      5: "180 70% 50%",
    },
    typography: defaultTypography,
    spacing: defaultSpacing,
    shadows: defaultShadows,
    transitions: defaultTransitions,
  },
];

function getSystemTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getColorScheme(theme: Theme): "light" | "dark" {
  return theme === "system" ? getSystemTheme() : theme;
}

interface ThemeState {
  theme: Theme;
  currentTheme: FullTheme;
  customThemes: FullTheme[];
  sidebarCollapsed: boolean;
  setTheme: (theme: Theme) => void;
  setCurrentTheme: (theme: FullTheme) => void;
  setPrimaryColor: (color: string) => void;
  setRadius: (radius: string) => void;
  updateColors: (colors: Partial<ThemeColors>) => void;
  updateSidebar: (sidebar: Partial<ThemeSidebar>) => void;
  updateTypography: (typography: Partial<ThemeTypography>) => void;
  updateSpacing: (spacing: Partial<ThemeSpacing>) => void;
  updateShadows: (shadows: Partial<ThemeShadows>) => void;
  updateTransitions: (transitions: Partial<ThemeTransitions>) => void;
  updateChart: (chart: Partial<ThemeChart>) => void;
  setCustomCss: (css: string) => void;
  addCustomTheme: (theme: FullTheme) => void;
  removeCustomTheme: (id: string) => void;
  applyTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  resetToDefault: () => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: "light",
      currentTheme: defaultLightTheme,
      customThemes: [],
      sidebarCollapsed: false,

      setTheme: (theme: Theme) => {
        const colorScheme = getColorScheme(theme);
        const newTheme =
          colorScheme === "dark" ? defaultDarkTheme : defaultLightTheme;
        set({
          theme,
          currentTheme: { ...get().currentTheme, ...newTheme, theme },
        });
        get().applyTheme();
      },

      setCurrentTheme: (currentTheme: FullTheme) => {
        set({ currentTheme, theme: currentTheme.theme });
        get().applyTheme();
      },

      setPrimaryColor: (color: string) => {
        get().updateColors({ primary: color, primaryForeground: "0 0% 100%" });
      },

      setRadius: (radius: string) => {
        get().updateSpacing({ radius });
      },

      updateColors: (colors) => {
        const newTheme = {
          ...get().currentTheme,
          colors: { ...get().currentTheme.colors, ...colors },
        };
        set({ currentTheme: newTheme });
        get().applyTheme();
      },

      updateSidebar: (sidebar) => {
        const newTheme = {
          ...get().currentTheme,
          sidebar: { ...get().currentTheme.sidebar, ...sidebar },
        };
        set({ currentTheme: newTheme });
        get().applyTheme();
      },

      updateTypography: (typography) => {
        const newTheme = {
          ...get().currentTheme,
          typography: { ...get().currentTheme.typography, ...typography },
        };
        set({ currentTheme: newTheme });
        get().applyTheme();
      },

      updateSpacing: (spacing) => {
        const newTheme = {
          ...get().currentTheme,
          spacing: { ...get().currentTheme.spacing, ...spacing },
        };
        set({ currentTheme: newTheme });
        get().applyTheme();
      },

      updateShadows: (shadows) => {
        const newTheme = {
          ...get().currentTheme,
          shadows: { ...get().currentTheme.shadows, ...shadows },
        };
        set({ currentTheme: newTheme });
        get().applyTheme();
      },

      updateTransitions: (transitions) => {
        const newTheme = {
          ...get().currentTheme,
          transitions: { ...get().currentTheme.transitions, ...transitions },
        };
        set({ currentTheme: newTheme });
        get().applyTheme();
      },

      updateChart: (chart) => {
        const newTheme = {
          ...get().currentTheme,
          chart: { ...get().currentTheme.chart, ...chart },
        };
        set({ currentTheme: newTheme });
        get().applyTheme();
      },

      setCustomCss: (css: string) => {
        const newTheme = { ...get().currentTheme, customCss: css };
        set({ currentTheme: newTheme });
        get().applyTheme();
      },

      addCustomTheme: (theme: FullTheme) => {
        set({ customThemes: [...get().customThemes, theme] });
      },

      removeCustomTheme: (id: string) => {
        set({ customThemes: get().customThemes.filter((t) => t.id !== id) });
      },

      setSidebarCollapsed: (sidebarCollapsed: boolean) => {
        set({ sidebarCollapsed });
      },

      resetToDefault: () => {
        const colorScheme = getColorScheme(get().theme);
        const defaultTheme =
          colorScheme === "dark" ? defaultDarkTheme : defaultLightTheme;
        set({ currentTheme: { ...defaultTheme, theme: get().theme } });
        get().applyTheme();
      },

      applyTheme: () => {
        const { currentTheme, theme } = get();
        const resolvedTheme = theme === "system" ? getSystemTheme() : theme;
        const colors =
          resolvedTheme === "dark"
            ? { ...defaultDarkColors, ...currentTheme.colors }
            : { ...defaultLightColors, ...currentTheme.colors };
        const sidebar =
          resolvedTheme === "dark"
            ? { ...defaultDarkSidebar, ...currentTheme.sidebar }
            : { ...defaultSidebar, ...currentTheme.sidebar };
        const chart =
          resolvedTheme === "dark"
            ? { ...defaultDarkChart, ...currentTheme.chart }
            : { ...defaultChart, ...currentTheme.chart };

        const root = document.documentElement;
        root.classList.remove("light", "dark");
        root.classList.add(resolvedTheme);

        // Apply colors
        Object.entries(colors).forEach(([key, value]) => {
          root.style.setProperty(`--${key}`, value);
        });

        // Apply sidebar
        Object.entries(sidebar).forEach(([key, value]) => {
          root.style.setProperty(`--sidebar-${key}`, value);
        });

        // Apply chart colors
        Object.entries(chart).forEach(([key, value]) => {
          root.style.setProperty(`--chart-${key}`, value);
        });

        // Apply typography
        Object.entries(currentTheme.typography).forEach(([key, value]) => {
          const cssKey = key.replace(/([A-Z])/g, "-$1").toLowerCase();
          root.style.setProperty(`--font-${cssKey}`, value);
          if (key.startsWith("text")) {
            root.style.setProperty(`--text-${key.slice(4)}`, value);
          }
        });

        // Apply spacing
        Object.entries(currentTheme.spacing).forEach(([key, value]) => {
          if (key === "radius") {
            root.style.setProperty(`--${key}`, value);
          } else {
            root.style.setProperty(
              `--${key.replace(/([A-Z])/g, "-$1").toLowerCase()}`,
              value,
            );
          }
        });

        // Apply shadows
        Object.entries(currentTheme.shadows).forEach(([key, value]) => {
          root.style.setProperty(`--shadow-${key}`, value);
        });

        // Apply transitions
        Object.entries(currentTheme.transitions).forEach(([key, value]) => {
          root.style.setProperty(
            `--${key.replace(/([A-Z])/g, "-$1").toLowerCase()}`,
            value,
          );
        });

        // Remove existing custom style tag
        const existingCustom = document.getElementById("buildlish-custom-css");
        if (existingCustom) existingCustom.remove();

        // Apply custom CSS
        if (currentTheme.customCss) {
          const style = document.createElement("style");
          style.id = "buildlish-custom-css";
          style.textContent = currentTheme.customCss;
          document.head.appendChild(style);
        }
      },
    }),
    {
      name: "buildlish-theme",
      partialize: (state) => ({
        theme: state.theme,
        currentTheme: state.currentTheme,
        customThemes: state.customThemes,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
      onRehydrateStorage: () => {
        return (state: ThemeState | undefined) => {
          if (state) {
            setTimeout(() => state.applyTheme(), 0);
          }
        };
      },
    },
  ),
);

export { defaultLightTheme, defaultDarkTheme };
