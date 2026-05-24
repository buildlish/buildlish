# Theme Kit

Token-driven theming for the Buildlish UI. Components consume CSS variables (`--bl-bg`, `--bl-fg`, `--bl-accent`, …) and `<ThemeProvider>` injects the right values per theme. Swap themes at runtime; the entire UI repaints without touching component code.

Ships with **10 curated themes** vendored from the [open-design](https://github.com/nexu-io/open-design) catalog (Apache-2.0): **Stripe, Linear, Notion, Vercel, Apple, Airbnb, Cursor, Claude, Arc, Bento**. The full upstream catalog has ~152 systems — adding any one is a single file copy + one registry entry.

## Surface

| Surface | Purpose |
|---|---|
| `<ThemeProvider theme="…" global?>` | Apply a theme to a subtree (or globally) |
| `useTheme()` / `useOptionalTheme()` | Read the active theme inside components |
| `ThemeRegistry` | Catalog (get/has/list/byCategory/setDefault/resolve) |
| `registerTheme({…})` | Public SDK alias |
| `registerBuiltinThemes()` | Loads the 10 vendored themes at boot |
| `BUILTIN_THEME_IDS` | Array of vendored ids |

## Quickstart

### Apply a theme

```tsx
import { ThemeProvider } from '@/core/ThemeKit'

export function App() {
  return (
    <ThemeProvider theme="stripe" global>
      <Shell />
    </ThemeProvider>
  )
}
```

`global` injects the tokens onto the document `<head>` so portals, modals, and toasts pick them up. Drop `global` to scope the theme to a single subtree (useful for "preview this theme in a card" UIs).

### Read the active theme

```tsx
import { useTheme } from '@/core/ThemeKit'

function ModeAwareIcon() {
  const { mode } = useTheme()
  return mode === 'dark' ? <Moon /> : <Sun />
}
```

### Register a custom theme

```ts
import { registerTheme } from '@/core/ThemeKit'

registerTheme({
  id: 'acme-warm',
  name: 'Acme Warm',
  category: 'Friendly',
  mode: 'light',
  tokens: {
    bg: '#fffbf5',
    fg: '#1a1a1a',
    muted: '#666',
    accent: '#e85d04',
    border: '#f4e7d6',
    fontDisplay: 'Söhne, system-ui, sans-serif',
    radiusMd: '6px',
    radiusLg: '12px',
  },
})
```

Or pass raw CSS for more control (gradients, keyframes, signature effects):

```ts
registerTheme({
  id: 'acme-warm',
  name: 'Acme Warm',
  css: `
    :root {
      --bl-bg: #fffbf5;
      --bl-fg: #1a1a1a;
      --bl-accent: #e85d04;
    }
    @keyframes aurora { /* … */ }
    .signature-glow { animation: aurora 6s linear infinite; }
  `,
})
```

## Consuming tokens in components

Three equivalent ways — pick what fits the call site:

```tsx
// 1. Inline style
<div style={{ background: 'var(--bl-bg)', color: 'var(--bl-fg)' }} />

// 2. Tailwind arbitrary properties
<div className="bg-[var(--bl-bg)] text-[var(--bl-fg)] rounded-[var(--bl-radius-md)]" />

// 3. Hook for runtime decisions
const { mode } = useTheme()
```

## Token vocabulary

Adopted verbatim from open-design's [tokens.css](https://github.com/nexu-io/open-design) schema so all 152 upstream systems work without translation.

| Group | Tokens |
|---|---|
| Surfaces | `bg`, `surface`, `surface-warm`, `surface-2`, `surface-3` |
| Foreground | `fg`, `fg-2`, `muted`, `meta` |
| Borders | `border`, `border-soft` |
| Accent | `accent`, `accent-on`, `accent-hover`, `accent-active` |
| Semantic | `success`, `warn`, `danger`, `info` |
| Type family | `font-display`, `font-body`, `font-mono` |
| Type scale | `text-xs` … `text-4xl` |
| Line / tracking | `leading-body`, `leading-tight`, `tracking-display` |
| Spacing | `space-1` … `space-12`, `section-y-*` |
| Radius | `radius-sm/md/lg/pill` |
| Elevation | `elev-flat`, `elev-ring`, `elev-raised`, `focus-ring` |
| Motion | `motion-fast` |

Anything not in this vocabulary lands under `tokens.extra` and becomes a raw `--bl-<key>` variable.

## Vendored themes

| Theme | Mode | Category | Signature |
|---|---|---|---|
| `stripe` | light | Premium | Signature violet `#533afd`, navy `#061b31` headings, blue-tinted multi-layer shadows |
| `linear` | dark | Editorial | Aurora purple over near-black, mono labels, restrained motion |
| `notion` | light | Editorial | Cream surfaces, deep ink text, single warm accent |
| `vercel` | both | Developer | Pure black-and-white, geometric mark, theme-switchable |
| `apple` | light | Premium | Generous whitespace, SF Pro stack, soft elevation |
| `airbnb` | light | Friendly | Coral accent, rounded edges, photographic warmth |
| `cursor` | dark | Developer | IDE-grade contrast, electric accents, dense mono |
| `claude` | light | Editorial | Cream + tan surfaces, serif display, ink-on-paper |
| `arc` | light | Playful | Gradient accents, glass blur, soft shadows |
| `bento` | light | Playful | Bold blocks, candy palette, soft shadows |

See `themes/ATTRIBUTION.md` for source mapping and re-vendoring instructions.

## How themes connect to personas

A persona row's `metadata.themeId` (set in the Personas module's admin) tells the shell which theme to apply for users who match that persona. The Shell Kit's `WorkbenchShell` reads it and hands it to `<ThemeProvider>` — same JWT-driven flow as `personaShellCode`.

```ts
// Personas admin → edit row →
{
  code: 'sales_manager',
  shellCode: 'workbench',
  metadata: { themeId: 'linear' }   // ← persona-scoped theme
}
```

End result: sales managers see Linear, dealers see Airbnb, customers see whatever the portal persona configures — all driven by data, no code changes.

## What this PR deliberately does NOT do

- **Does not migrate existing components to consume `--bl-*` tokens.** That happens incrementally as we touch each component. The kit is additive — themes register, the provider is available, but legacy components keep using their hardcoded colors until refactored.
- **No Tailwind plugin yet.** Right now consumers use arbitrary-property syntax (`bg-[var(--bl-bg)]`) or inline styles. A Tailwind plugin that maps `bg-surface`, `text-fg`, etc. to the variables is a follow-up.
- **No persona admin UI for theme picking.** The `metadata.themeId` field works today via direct edit; a proper picker lands in the persona-form view override.
