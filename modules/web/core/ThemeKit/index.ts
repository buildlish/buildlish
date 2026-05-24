/**
 * Theme Kit — public API.
 *
 * Surface:
 *
 *   - <ThemeProvider theme="…">         apply a theme to the subtree
 *   - useTheme() / useOptionalTheme()   read active theme inside components
 *   - ThemeRegistry                     read/write the catalog
 *   - registerTheme({ … })              public SDK alias
 *   - registerBuiltinThemes()           call once at boot to load the
 *                                       10 vendored open-design themes
 *   - BUILTIN_THEME_IDS                 array of vendored ids
 *
 * Quickstart — pick a theme on the shell:
 *
 *   import { ThemeProvider, registerBuiltinThemes } from '@/core/ThemeKit'
 *
 *   // once at boot:
 *   registerBuiltinThemes()
 *
 *   // in your shell:
 *   <ThemeProvider theme={user.preferences.themeId || 'vercel'} global>
 *     <App />
 *   </ThemeProvider>
 *
 * Quickstart — register a custom theme:
 *
 *   import { registerTheme } from '@/core/ThemeKit'
 *
 *   registerTheme({
 *     id: 'acme-warm',
 *     name: 'Acme Warm',
 *     description: 'Custom brand palette for Acme tenant',
 *     mode: 'light',
 *     tokens: {
 *       bg: '#fffbf5', fg: '#1a1a1a', accent: '#e85d04',
 *       fontDisplay: 'Söhne, system-ui, sans-serif',
 *       radiusMd: '6px', radiusLg: '12px',
 *     },
 *   })
 *
 *   // …then on the shell:
 *   <ThemeProvider theme="acme-warm" />
 *
 * Consuming tokens in your components:
 *
 *   - Use the `--bl-<token>` CSS variables directly:
 *       <div style={{ background: 'var(--bl-bg)', color: 'var(--bl-fg)' }}>
 *
 *   - Or via Tailwind arbitrary properties:
 *       <div className="bg-[var(--bl-bg)] text-[var(--bl-fg)] rounded-[var(--bl-radius-md)]">
 *
 *   - Or via the `useTheme()` hook for runtime decisions:
 *       const { theme, mode } = useTheme()
 *       if (mode === 'dark') { … }
 */

export { ThemeProvider, useTheme, useOptionalTheme } from './ThemeProvider'
export type { ThemeProviderProps } from './ThemeProvider'

export { ThemeRegistry, registerTheme } from './ThemeRegistry'

export type { Theme, ThemeTokens, ThemeMode } from './types'

export { registerBuiltinThemes, BUILTIN_THEME_IDS } from './themes'
