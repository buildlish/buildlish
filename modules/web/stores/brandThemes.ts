/**
 * Brand-grade design system presets — inspired by industry-leading product UIs.
 *
 * Each theme is a complete, portable design language: colors, typography,
 * spacing, shadows, transitions. Swap themes and the entire app re-skins.
 *
 * Design spec files live in `modules/web/themes/<name>/DESIGN.md` — those
 * Markdown files are the source of truth (AI-editable, human-readable).
 * The TypeScript objects here are the runtime representation.
 */
import type {
  FullTheme,
  ThemeColors,
  ThemeSpacing,
  ThemeShadows,
  ThemeTransitions,
} from "./theme";

// ─── Shared base values ──────────────────────────────────────

const baseLightColors: ThemeColors = {
  background: "0 0% 100%",
  foreground: "0 0% 9%",
  card: "0 0% 100%",
  cardForeground: "0 0% 9%",
  popover: "0 0% 100%",
  popoverForeground: "0 0% 9%",
  primary: "0 0% 9%",
  primaryForeground: "0 0% 98%",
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
  info: "210 92% 48%",
  infoForeground: "0 0% 100%",
  border: "0 0% 89%",
  input: "0 0% 89%",
  ring: "0 0% 9%",
};

const baseDarkColors: ThemeColors = {
  background: "0 0% 6%",
  foreground: "0 0% 94%",
  card: "0 0% 9%",
  cardForeground: "0 0% 94%",
  popover: "0 0% 9%",
  popoverForeground: "0 0% 94%",
  primary: "0 0% 94%",
  primaryForeground: "0 0% 9%",
  secondary: "0 0% 14%",
  secondaryForeground: "0 0% 94%",
  muted: "0 0% 14%",
  mutedForeground: "0 0% 55%",
  accent: "0 0% 14%",
  accentForeground: "0 0% 94%",
  destructive: "0 62% 45%",
  destructiveForeground: "0 0% 98%",
  success: "153 53% 38%",
  successForeground: "0 0% 98%",
  warning: "38 80% 45%",
  warningForeground: "0 0% 98%",
  info: "210 80% 50%",
  infoForeground: "0 0% 98%",
  border: "0 0% 18%",
  input: "0 0% 18%",
  ring: "0 0% 94%",
};

const sharpSpacing: ThemeSpacing = { radius: "0.375rem", headerHeight: "3rem", sidebarWidth: "14rem" };
const roundSpacing: ThemeSpacing = { radius: "0.75rem", headerHeight: "3.25rem", sidebarWidth: "15rem" };
const friendlySpacing: ThemeSpacing = { radius: "0.625rem", headerHeight: "3rem", sidebarWidth: "15rem" };
const flatSpacing: ThemeSpacing = { radius: "0.25rem", headerHeight: "2.75rem", sidebarWidth: "14rem" };

const sharpTransitions: ThemeTransitions = {
  easeOut: "cubic-bezier(0.32, 0.72, 0, 1)",
  easeSpring: "cubic-bezier(0.16, 1, 0.3, 1)",
  durationFast: "120ms",
  durationNormal: "180ms",
  durationSlow: "260ms",
};

const smoothTransitions: ThemeTransitions = {
  easeOut: "cubic-bezier(0.4, 0, 0.2, 1)",
  easeSpring: "cubic-bezier(0.22, 1, 0.36, 1)",
  durationFast: "150ms",
  durationNormal: "220ms",
  durationSlow: "320ms",
};

// Premium polished shadow stack — used by Linear, Stripe
const polishedShadows: ThemeShadows = {
  xs: "0 1px 2px 0 rgba(0,0,0,0.04), 0 0 0 1px rgba(0,0,0,0.04)",
  sm: "0 1px 3px 0 rgba(0,0,0,0.05), 0 1px 2px -1px rgba(0,0,0,0.06)",
  md: "0 4px 6px -1px rgba(0,0,0,0.07), 0 2px 4px -2px rgba(0,0,0,0.06)",
  lg: "0 10px 15px -3px rgba(0,0,0,0.08), 0 4px 6px -4px rgba(0,0,0,0.06)",
};

// Crisp shadow stack — used by Vercel (sharp, defined edges)
const crispShadows: ThemeShadows = {
  xs: "0 0 0 1px rgba(0,0,0,0.06)",
  sm: "0 0 0 1px rgba(0,0,0,0.06), 0 1px 2px 0 rgba(0,0,0,0.05)",
  md: "0 0 0 1px rgba(0,0,0,0.06), 0 4px 8px -2px rgba(0,0,0,0.08)",
  lg: "0 0 0 1px rgba(0,0,0,0.06), 0 12px 24px -4px rgba(0,0,0,0.12)",
};

// Soft shadow stack — used by Notion, Apple (gentle, organic)
const softShadows: ThemeShadows = {
  xs: "0 1px 2px 0 rgba(15,15,15,0.04)",
  sm: "0 1px 3px 0 rgba(15,15,15,0.06), 0 1px 2px -1px rgba(15,15,15,0.04)",
  md: "0 4px 12px -2px rgba(15,15,15,0.08), 0 2px 6px -2px rgba(15,15,15,0.04)",
  lg: "0 12px 28px -6px rgba(15,15,15,0.12), 0 4px 12px -4px rgba(15,15,15,0.06)",
};

// Bold shadow stack — used by Enterprise (defined, authoritative)
const boldShadows: ThemeShadows = {
  xs: "0 1px 2px 0 rgba(0,0,0,0.08)",
  sm: "0 2px 4px -1px rgba(0,0,0,0.1), 0 1px 2px 0 rgba(0,0,0,0.06)",
  md: "0 6px 12px -2px rgba(0,0,0,0.12), 0 3px 6px -2px rgba(0,0,0,0.08)",
  lg: "0 16px 32px -4px rgba(0,0,0,0.16), 0 6px 12px -4px rgba(0,0,0,0.1)",
};

// ─── Linear — graphite, electric violet, precision ──────────

const linearLight: FullTheme = {
  name: "Linear",
  isDefault: false,
  theme: "light",
  colors: {
    ...baseLightColors,
    background: "210 17% 98%",
    foreground: "215 25% 14%",
    card: "0 0% 100%",
    cardForeground: "215 25% 14%",
    popover: "0 0% 100%",
    popoverForeground: "215 25% 14%",
    primary: "234 89% 65%",            // electric violet #5E6AD2
    primaryForeground: "0 0% 100%",
    secondary: "210 17% 95%",
    secondaryForeground: "215 25% 14%",
    muted: "210 17% 96%",
    mutedForeground: "215 12% 45%",
    accent: "234 100% 96%",
    accentForeground: "234 89% 40%",
    border: "215 14% 91%",
    input: "215 14% 91%",
    ring: "234 89% 65%",
  },
  sidebar: {
    background: "210 20% 99%",
    foreground: "215 22% 26%",
    primary: "234 89% 65%",
    primaryForeground: "0 0% 100%",
    accent: "210 17% 94%",
    accentForeground: "215 25% 14%",
    border: "215 14% 91%",
    ring: "234 89% 65%",
  },
  chart: { 1: "234 89% 65%", 2: "175 60% 45%", 3: "263 70% 60%", 4: "200 80% 50%", 5: "320 65% 60%" },
  typography: {
    fontFamily: '"Inter", "InterVariable", ui-sans-serif, system-ui, sans-serif',
    headingFont: '"Inter", "InterVariable", ui-sans-serif, system-ui, sans-serif',
    monoFont: '"JetBrains Mono", "Fira Code", ui-monospace, monospace',
    textXs: "0.75rem", textSm: "0.8125rem", textBase: "0.875rem",
    textLg: "1rem", textXl: "1.125rem", text2xl: "1.375rem", text3xl: "1.75rem",
  },
  spacing: sharpSpacing,
  shadows: polishedShadows,
  transitions: sharpTransitions,
};

const linearDark: FullTheme = {
  ...linearLight,
  name: "Linear Dark",
  theme: "dark",
  colors: {
    ...baseDarkColors,
    background: "232 14% 8%",
    foreground: "210 17% 92%",
    card: "232 14% 10%",
    cardForeground: "210 17% 92%",
    popover: "232 14% 10%",
    popoverForeground: "210 17% 92%",
    primary: "234 89% 70%",
    primaryForeground: "232 14% 8%",
    secondary: "232 14% 14%",
    secondaryForeground: "210 17% 92%",
    muted: "232 14% 14%",
    mutedForeground: "215 12% 55%",
    accent: "234 40% 18%",
    accentForeground: "234 89% 80%",
    border: "232 14% 17%",
    input: "232 14% 17%",
    ring: "234 89% 70%",
  },
  sidebar: {
    background: "232 14% 7%",
    foreground: "210 17% 88%",
    primary: "234 89% 70%",
    primaryForeground: "232 14% 8%",
    accent: "232 14% 13%",
    accentForeground: "210 17% 92%",
    border: "232 14% 15%",
    ring: "234 89% 70%",
  },
};

// ─── Stripe — indigo blue, polished, premium ───────────────

const stripeLight: FullTheme = {
  name: "Stripe",
  isDefault: false,
  theme: "light",
  colors: {
    ...baseLightColors,
    background: "210 60% 99%",
    foreground: "222 47% 11%",
    card: "0 0% 100%",
    cardForeground: "222 47% 11%",
    popover: "0 0% 100%",
    popoverForeground: "222 47% 11%",
    primary: "243 75% 59%",            // Stripe blue #635BFF
    primaryForeground: "0 0% 100%",
    secondary: "210 40% 96%",
    secondaryForeground: "222 47% 11%",
    muted: "210 40% 96%",
    mutedForeground: "215 16% 47%",
    accent: "243 100% 97%",
    accentForeground: "243 75% 45%",
    border: "214 32% 91%",
    input: "214 32% 91%",
    ring: "243 75% 59%",
  },
  sidebar: {
    background: "210 60% 99%",
    foreground: "222 30% 26%",
    primary: "243 75% 59%",
    primaryForeground: "0 0% 100%",
    accent: "210 40% 95%",
    accentForeground: "222 47% 11%",
    border: "214 32% 91%",
    ring: "243 75% 59%",
  },
  chart: { 1: "243 75% 59%", 2: "171 76% 36%", 3: "262 83% 58%", 4: "192 91% 36%", 5: "32 95% 44%" },
  typography: {
    fontFamily: '"Inter", "Sohne", ui-sans-serif, system-ui, sans-serif',
    headingFont: '"Inter", "Sohne", ui-sans-serif, system-ui, sans-serif',
    monoFont: '"Source Code Pro", "Menlo", ui-monospace, monospace',
    textXs: "0.75rem", textSm: "0.875rem", textBase: "0.9375rem",
    textLg: "1.0625rem", textXl: "1.25rem", text2xl: "1.5rem", text3xl: "1.875rem",
  },
  spacing: roundSpacing,
  shadows: polishedShadows,
  transitions: smoothTransitions,
};

const stripeDark: FullTheme = {
  ...stripeLight,
  name: "Stripe Dark",
  theme: "dark",
  colors: {
    ...baseDarkColors,
    background: "222 47% 7%",
    foreground: "210 40% 96%",
    card: "222 47% 9%",
    cardForeground: "210 40% 96%",
    popover: "222 47% 9%",
    popoverForeground: "210 40% 96%",
    primary: "243 75% 70%",
    primaryForeground: "222 47% 7%",
    secondary: "222 30% 14%",
    secondaryForeground: "210 40% 96%",
    muted: "222 30% 14%",
    mutedForeground: "215 16% 60%",
    accent: "243 50% 18%",
    accentForeground: "243 75% 85%",
    border: "222 30% 18%",
    input: "222 30% 18%",
    ring: "243 75% 70%",
  },
  sidebar: {
    background: "222 47% 6%",
    foreground: "210 40% 90%",
    primary: "243 75% 70%",
    primaryForeground: "222 47% 7%",
    accent: "222 30% 12%",
    accentForeground: "210 40% 96%",
    border: "222 30% 16%",
    ring: "243 75% 70%",
  },
};

// ─── Vercel — pure black/white, sharp, brutal ──────────────

const vercelLight: FullTheme = {
  name: "Vercel",
  isDefault: false,
  theme: "light",
  colors: {
    ...baseLightColors,
    background: "0 0% 100%",
    foreground: "0 0% 9%",
    card: "0 0% 100%",
    cardForeground: "0 0% 9%",
    popover: "0 0% 100%",
    popoverForeground: "0 0% 9%",
    primary: "0 0% 9%",                // pure black
    primaryForeground: "0 0% 100%",
    secondary: "0 0% 96%",
    secondaryForeground: "0 0% 9%",
    muted: "0 0% 96%",
    mutedForeground: "0 0% 45%",
    accent: "0 0% 94%",
    accentForeground: "0 0% 9%",
    border: "0 0% 92%",
    input: "0 0% 92%",
    ring: "0 0% 9%",
  },
  sidebar: {
    background: "0 0% 100%",
    foreground: "0 0% 26%",
    primary: "0 0% 9%",
    primaryForeground: "0 0% 100%",
    accent: "0 0% 95%",
    accentForeground: "0 0% 9%",
    border: "0 0% 92%",
    ring: "0 0% 9%",
  },
  chart: { 1: "0 0% 9%", 2: "0 0% 35%", 3: "0 0% 55%", 4: "210 92% 48%", 5: "0 72% 51%" },
  typography: {
    fontFamily: '"Geist", "GeistSans", "Inter", ui-sans-serif, system-ui, sans-serif',
    headingFont: '"Geist", "GeistSans", "Inter", ui-sans-serif, system-ui, sans-serif',
    monoFont: '"Geist Mono", "JetBrains Mono", ui-monospace, monospace',
    textXs: "0.75rem", textSm: "0.875rem", textBase: "0.9375rem",
    textLg: "1.0625rem", textXl: "1.25rem", text2xl: "1.5rem", text3xl: "1.875rem",
  },
  spacing: flatSpacing,
  shadows: crispShadows,
  transitions: sharpTransitions,
};

const vercelDark: FullTheme = {
  ...vercelLight,
  name: "Vercel Dark",
  theme: "dark",
  colors: {
    ...baseDarkColors,
    background: "0 0% 4%",
    foreground: "0 0% 98%",
    card: "0 0% 6%",
    cardForeground: "0 0% 98%",
    popover: "0 0% 6%",
    popoverForeground: "0 0% 98%",
    primary: "0 0% 98%",
    primaryForeground: "0 0% 9%",
    secondary: "0 0% 11%",
    secondaryForeground: "0 0% 98%",
    muted: "0 0% 11%",
    mutedForeground: "0 0% 60%",
    accent: "0 0% 14%",
    accentForeground: "0 0% 98%",
    border: "0 0% 14%",
    input: "0 0% 14%",
    ring: "0 0% 98%",
  },
  sidebar: {
    background: "0 0% 4%",
    foreground: "0 0% 90%",
    primary: "0 0% 98%",
    primaryForeground: "0 0% 9%",
    accent: "0 0% 10%",
    accentForeground: "0 0% 98%",
    border: "0 0% 12%",
    ring: "0 0% 98%",
  },
};

// ─── Notion — warm cream, soft black, friendly ─────────────

const notionLight: FullTheme = {
  name: "Notion",
  isDefault: false,
  theme: "light",
  colors: {
    ...baseLightColors,
    background: "30 30% 99%",
    foreground: "0 0% 14%",
    card: "0 0% 100%",
    cardForeground: "0 0% 14%",
    popover: "0 0% 100%",
    popoverForeground: "0 0% 14%",
    primary: "0 0% 14%",
    primaryForeground: "30 30% 99%",
    secondary: "30 15% 95%",
    secondaryForeground: "0 0% 14%",
    muted: "30 15% 95%",
    mutedForeground: "0 0% 46%",
    accent: "30 20% 92%",
    accentForeground: "0 0% 14%",
    border: "30 10% 88%",
    input: "30 10% 88%",
    ring: "0 0% 14%",
  },
  sidebar: {
    background: "30 25% 97%",
    foreground: "0 0% 30%",
    primary: "0 0% 14%",
    primaryForeground: "30 30% 99%",
    accent: "30 20% 92%",
    accentForeground: "0 0% 14%",
    border: "30 10% 88%",
    ring: "0 0% 14%",
  },
  chart: { 1: "12 76% 56%", 2: "35 78% 50%", 3: "150 50% 42%", 4: "210 80% 50%", 5: "280 60% 55%" },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    headingFont: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    monoFont: '"SF Mono", "JetBrains Mono", ui-monospace, monospace',
    textXs: "0.75rem", textSm: "0.875rem", textBase: "1rem",
    textLg: "1.125rem", textXl: "1.25rem", text2xl: "1.625rem", text3xl: "2rem",
  },
  spacing: friendlySpacing,
  shadows: softShadows,
  transitions: smoothTransitions,
};

const notionDark: FullTheme = {
  ...notionLight,
  name: "Notion Dark",
  theme: "dark",
  colors: {
    ...baseDarkColors,
    background: "0 0% 12%",
    foreground: "0 0% 95%",
    card: "0 0% 15%",
    cardForeground: "0 0% 95%",
    popover: "0 0% 15%",
    popoverForeground: "0 0% 95%",
    primary: "0 0% 95%",
    primaryForeground: "0 0% 12%",
    secondary: "0 0% 18%",
    secondaryForeground: "0 0% 95%",
    muted: "0 0% 18%",
    mutedForeground: "0 0% 60%",
    accent: "0 0% 22%",
    accentForeground: "0 0% 95%",
    border: "0 0% 20%",
    input: "0 0% 20%",
    ring: "0 0% 95%",
  },
  sidebar: {
    background: "0 0% 10%",
    foreground: "0 0% 88%",
    primary: "0 0% 95%",
    primaryForeground: "0 0% 12%",
    accent: "0 0% 16%",
    accentForeground: "0 0% 95%",
    border: "0 0% 18%",
    ring: "0 0% 95%",
  },
};

// ─── Apple — pristine, system blue, elegant ────────────────

const appleLight: FullTheme = {
  name: "Apple",
  isDefault: false,
  theme: "light",
  colors: {
    ...baseLightColors,
    background: "0 0% 98%",
    foreground: "0 0% 11%",
    card: "0 0% 100%",
    cardForeground: "0 0% 11%",
    popover: "0 0% 100%",
    popoverForeground: "0 0% 11%",
    primary: "211 100% 50%",          // SF system blue #007AFF
    primaryForeground: "0 0% 100%",
    secondary: "210 25% 96%",
    secondaryForeground: "0 0% 11%",
    muted: "210 25% 96%",
    mutedForeground: "210 10% 48%",
    accent: "211 100% 95%",
    accentForeground: "211 100% 35%",
    border: "210 16% 88%",
    input: "210 16% 88%",
    ring: "211 100% 50%",
  },
  sidebar: {
    background: "210 25% 98%",
    foreground: "0 0% 26%",
    primary: "211 100% 50%",
    primaryForeground: "0 0% 100%",
    accent: "210 25% 94%",
    accentForeground: "0 0% 11%",
    border: "210 16% 88%",
    ring: "211 100% 50%",
  },
  chart: { 1: "211 100% 50%", 2: "142 71% 45%", 3: "35 91% 55%", 4: "0 91% 60%", 5: "262 83% 58%" },
  typography: {
    fontFamily: '"SF Pro Text", "SF Pro Display", -apple-system, BlinkMacSystemFont, sans-serif',
    headingFont: '"SF Pro Display", -apple-system, BlinkMacSystemFont, sans-serif',
    monoFont: '"SF Mono", "Menlo", ui-monospace, monospace',
    textXs: "0.75rem", textSm: "0.8125rem", textBase: "0.9375rem",
    textLg: "1.0625rem", textXl: "1.1875rem", text2xl: "1.4375rem", text3xl: "1.8125rem",
  },
  spacing: roundSpacing,
  shadows: softShadows,
  transitions: smoothTransitions,
};

const appleDark: FullTheme = {
  ...appleLight,
  name: "Apple Dark",
  theme: "dark",
  colors: {
    ...baseDarkColors,
    background: "0 0% 7%",
    foreground: "0 0% 96%",
    card: "0 0% 11%",
    cardForeground: "0 0% 96%",
    popover: "0 0% 11%",
    popoverForeground: "0 0% 96%",
    primary: "211 100% 55%",
    primaryForeground: "0 0% 100%",
    secondary: "0 0% 15%",
    secondaryForeground: "0 0% 96%",
    muted: "0 0% 15%",
    mutedForeground: "0 0% 60%",
    accent: "211 60% 20%",
    accentForeground: "211 100% 80%",
    border: "0 0% 18%",
    input: "0 0% 18%",
    ring: "211 100% 55%",
  },
  sidebar: {
    background: "0 0% 7%",
    foreground: "0 0% 90%",
    primary: "211 100% 55%",
    primaryForeground: "0 0% 100%",
    accent: "0 0% 13%",
    accentForeground: "0 0% 96%",
    border: "0 0% 16%",
    ring: "211 100% 55%",
  },
};

// ─── Cursor — neural cyan, dark-first, modern AI ───────────

const cursorDark: FullTheme = {
  name: "Cursor",
  isDefault: false,
  theme: "dark",
  colors: {
    ...baseDarkColors,
    background: "220 13% 9%",
    foreground: "0 0% 96%",
    card: "220 13% 11%",
    cardForeground: "0 0% 96%",
    popover: "220 13% 11%",
    popoverForeground: "0 0% 96%",
    primary: "189 100% 55%",          // neural cyan
    primaryForeground: "220 13% 9%",
    secondary: "220 13% 15%",
    secondaryForeground: "0 0% 96%",
    muted: "220 13% 15%",
    mutedForeground: "220 9% 58%",
    accent: "189 60% 20%",
    accentForeground: "189 100% 80%",
    border: "220 13% 18%",
    input: "220 13% 18%",
    ring: "189 100% 55%",
  },
  sidebar: {
    background: "220 13% 8%",
    foreground: "0 0% 90%",
    primary: "189 100% 55%",
    primaryForeground: "220 13% 9%",
    accent: "220 13% 13%",
    accentForeground: "0 0% 96%",
    border: "220 13% 16%",
    ring: "189 100% 55%",
  },
  chart: { 1: "189 100% 55%", 2: "263 70% 65%", 3: "320 75% 60%", 4: "150 70% 55%", 5: "38 92% 60%" },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
    headingFont: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
    monoFont: '"JetBrains Mono", "Fira Code", ui-monospace, monospace',
    textXs: "0.75rem", textSm: "0.8125rem", textBase: "0.875rem",
    textLg: "1rem", textXl: "1.125rem", text2xl: "1.375rem", text3xl: "1.75rem",
  },
  spacing: sharpSpacing,
  shadows: polishedShadows,
  transitions: sharpTransitions,
};

// ─── Arc — playful gradients, vibrant, social ──────────────

const arcLight: FullTheme = {
  name: "Arc",
  isDefault: false,
  theme: "light",
  colors: {
    ...baseLightColors,
    background: "320 30% 99%",
    foreground: "270 25% 12%",
    card: "0 0% 100%",
    cardForeground: "270 25% 12%",
    popover: "0 0% 100%",
    popoverForeground: "270 25% 12%",
    primary: "320 70% 55%",
    primaryForeground: "0 0% 100%",
    secondary: "320 25% 95%",
    secondaryForeground: "270 25% 12%",
    muted: "320 25% 95%",
    mutedForeground: "270 10% 45%",
    accent: "320 80% 92%",
    accentForeground: "320 70% 35%",
    border: "320 20% 88%",
    input: "320 20% 88%",
    ring: "320 70% 55%",
  },
  sidebar: {
    background: "320 30% 98%",
    foreground: "270 20% 25%",
    primary: "320 70% 55%",
    primaryForeground: "0 0% 100%",
    accent: "320 25% 93%",
    accentForeground: "270 25% 12%",
    border: "320 20% 88%",
    ring: "320 70% 55%",
  },
  chart: { 1: "320 70% 55%", 2: "210 80% 55%", 3: "150 60% 45%", 4: "38 95% 55%", 5: "263 70% 60%" },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
    headingFont: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    textXs: "0.75rem", textSm: "0.875rem", textBase: "0.9375rem",
    textLg: "1.0625rem", textXl: "1.25rem", text2xl: "1.5rem", text3xl: "1.875rem",
  },
  spacing: roundSpacing,
  shadows: softShadows,
  transitions: smoothTransitions,
};

// ─── Enterprise — corporate navy, conservative, formal ─────

const enterpriseLight: FullTheme = {
  name: "Enterprise",
  isDefault: false,
  theme: "light",
  colors: {
    ...baseLightColors,
    background: "210 20% 98%",
    foreground: "215 30% 15%",
    card: "0 0% 100%",
    cardForeground: "215 30% 15%",
    popover: "0 0% 100%",
    popoverForeground: "215 30% 15%",
    primary: "215 70% 28%",            // corporate navy
    primaryForeground: "0 0% 100%",
    secondary: "215 20% 94%",
    secondaryForeground: "215 30% 15%",
    muted: "215 20% 94%",
    mutedForeground: "215 12% 42%",
    accent: "215 50% 90%",
    accentForeground: "215 70% 22%",
    border: "215 15% 86%",
    input: "215 15% 86%",
    ring: "215 70% 28%",
  },
  sidebar: {
    background: "215 30% 15%",       // dark navy sidebar (bank-style)
    foreground: "210 20% 88%",
    primary: "210 100% 65%",
    primaryForeground: "215 30% 15%",
    accent: "215 25% 22%",
    accentForeground: "210 20% 95%",
    border: "215 25% 22%",
    ring: "210 100% 65%",
  },
  chart: { 1: "215 70% 35%", 2: "155 60% 35%", 3: "30 80% 45%", 4: "0 65% 45%", 5: "263 60% 45%" },
  typography: {
    fontFamily: '"Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
    headingFont: '"Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
    monoFont: '"Consolas", "Menlo", ui-monospace, monospace',
    textXs: "0.75rem", textSm: "0.8125rem", textBase: "0.875rem",
    textLg: "1rem", textXl: "1.125rem", text2xl: "1.375rem", text3xl: "1.75rem",
  },
  spacing: flatSpacing,
  shadows: boldShadows,
  transitions: sharpTransitions,
};

const enterpriseDark: FullTheme = {
  ...enterpriseLight,
  name: "Enterprise Dark",
  theme: "dark",
  colors: {
    ...baseDarkColors,
    background: "215 30% 8%",
    foreground: "210 20% 92%",
    card: "215 30% 11%",
    cardForeground: "210 20% 92%",
    popover: "215 30% 11%",
    popoverForeground: "210 20% 92%",
    primary: "210 100% 55%",
    primaryForeground: "215 30% 8%",
    secondary: "215 25% 16%",
    secondaryForeground: "210 20% 92%",
    muted: "215 25% 16%",
    mutedForeground: "215 12% 58%",
    accent: "215 60% 22%",
    accentForeground: "210 100% 80%",
    border: "215 25% 20%",
    input: "215 25% 20%",
    ring: "210 100% 55%",
  },
  sidebar: {
    background: "215 35% 6%",
    foreground: "210 20% 88%",
    primary: "210 100% 55%",
    primaryForeground: "215 30% 8%",
    accent: "215 30% 14%",
    accentForeground: "210 20% 92%",
    border: "215 25% 18%",
    ring: "210 100% 55%",
  },
};

// ─── Export ─────────────────────────────────────────────────

export interface BrandThemeMeta {
  theme: FullTheme;
  /** One-line tagline shown in the gallery card */
  tagline: string;
  /** Three signature words describing the aesthetic */
  vibes: [string, string, string];
  /** Industry / use-case fit */
  bestFor: string;
}

export const brandThemes: BrandThemeMeta[] = [
  { theme: linearLight,    tagline: "Precision tool aesthetic, electric violet accent.",   vibes: ["Sharp", "Fast", "Focused"],     bestFor: "Engineering, project management, dev tools" },
  { theme: linearDark,     tagline: "Graphite black with electric violet, late-night feel.", vibes: ["Dark", "Neon", "Minimal"],     bestFor: "Engineering teams, code-heavy apps" },
  { theme: stripeLight,    tagline: "Indigo blue, soft white, premium polish.",            vibes: ["Premium", "Trustworthy", "Polished"], bestFor: "Finance, payments, SaaS" },
  { theme: stripeDark,     tagline: "Deep navy, indigo glow, sophisticated.",              vibes: ["Sophisticated", "Calm", "Refined"], bestFor: "Finance dashboards" },
  { theme: vercelLight,    tagline: "Pure black on white, brutal minimalism, Geist sans.", vibes: ["Bold", "Minimal", "Geometric"], bestFor: "Marketing, agencies, design studios" },
  { theme: vercelDark,     tagline: "True black, sharp white, zero ornament.",             vibes: ["Pure", "Minimal", "Brutal"],    bestFor: "Documentation, developer tools" },
  { theme: notionLight,    tagline: "Warm cream, soft black, friendly and approachable.",  vibes: ["Warm", "Friendly", "Organic"],  bestFor: "Knowledge base, internal tools, HR" },
  { theme: notionDark,     tagline: "Soft charcoal, warm whites, easy on the eyes.",       vibes: ["Cozy", "Calm", "Readable"],     bestFor: "Long-form content, writing tools" },
  { theme: appleLight,     tagline: "Pristine system blue, SF Pro, native iOS feel.",      vibes: ["Elegant", "Native", "Refined"], bestFor: "Consumer apps, mobile-first" },
  { theme: appleDark,      tagline: "Deep black, system blue glow, premium dark mode.",    vibes: ["Premium", "Sleek", "Native"],   bestFor: "Consumer apps, mobile" },
  { theme: cursorDark,     tagline: "Neural cyan accent, dark-first, AI-native vibe.",     vibes: ["Smart", "Futuristic", "Bold"],  bestFor: "AI products, ML platforms" },
  { theme: arcLight,       tagline: "Vibrant magenta, playful gradients, social-forward.", vibes: ["Playful", "Vibrant", "Social"], bestFor: "Consumer, social, marketing" },
  { theme: enterpriseLight,tagline: "Corporate navy, dark sidebar, bank-grade trust.",     vibes: ["Trusted", "Formal", "Stable"],  bestFor: "Banking, insurance, government, ERP" },
  { theme: enterpriseDark, tagline: "Deep navy, bright blue, command-center feel.",        vibes: ["Authoritative", "Serious", "Mission-critical"], bestFor: "Ops, monitoring, control panels" },
];

export const brandThemesList: FullTheme[] = brandThemes.map((b) => b.theme);
