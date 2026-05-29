# Surfaces — one engine, many experiences

A **Surface** is a named, configurable experience that runs on the same
gateway, same modules, same data, but looks and behaves like a
completely separate app. Use surfaces to build:

- **`admin`** — internal back-office (default)
- **`portal`** — customer self-service (orders, invoices, support)
- **`dealer`** — partner portal (inventory, deal registration)
- **`website`** — public marketing site backed by the CMS module
- **`kiosk`** — touch-only checkout / queue-management app
- **`embed`** — iframeable widget for partner sites

Each surface owns its own:

- **Login screen** (or no login at all)
- **Onboarding wizard** (or none)
- **App shell** (sidebar/topbar layout)
- **Brand** (pinned `CompanyTheme` — overrides the company's active theme)
- **Auth provider** (local / OAuth / SAML / magic-link)
- **Allowed menus** (glob patterns — `crm/*`, `portal/orders/*`)
- **Allowed personas** (which user types can land here)

…all configured in the `surfaces` table — no per-surface fork of the
routing code.

## How resolution works

```
visitor → portal.acme.com/orders
        ↓
GET /api/surfaces/resolve?host=portal.acme.com&path=/orders
        ↓
matches surface { key: "portal", host: "portal.acme.com" }
        ↓
SurfaceContext exposes { surface }; every ComponentRegistry.resolve()
call in AppRouter passes { surface: "portal" } as scope.
        ↓
Anyone who registered `app.login:surface:portal` wins.
Falls through to `app.login` if nothing surface-scoped is registered.
```

Match order in `/api/surfaces/resolve`:

1. **Host** exact match (`portal.acme.com`)
2. **Longest `pathPrefix`** the URL starts with (`/portal/orders` beats `/portal`)
3. `isDefault = true`
4. Built-in fallback `{ key: 'default' }`

## Registering a surface-scoped override

Any module can swap any screen on any surface. Example: ship a stripped-
down portal login (just email + magic-link, no username field) without
touching `LoginView.tsx`:

```ts
// modules/portal/core/bootstrap.ts
import { ComponentRegistry } from '@buildlish/module-web'
import { PortalLogin } from '../components/PortalLogin'
import { PortalOnboarding } from '../components/PortalOnboarding'
import { PortalShell } from '../components/PortalShell'

ComponentRegistry.register('app.login:surface:portal',  PortalLogin)
ComponentRegistry.register('app.setup:surface:portal',  PortalOnboarding)
ComponentRegistry.register('app.shell:surface:portal',  PortalShell)
```

A visitor to `portal.acme.com` now lands on `PortalLogin`. A visitor to
the admin panel still lands on the default `LoginView`. Same code, same
process — different surface.

## Combining with personas

Surface beats persona — but they compose. If a tenant has *both* a
custom portal login *and* a special "VIP customer" persona login, the
resolution candidates are tried in order:

```
app.login:surface:portal      ← most specific
app.login:persona:vip
app.login                     ← falls back here if neither matches
```

## Brand inheritance

By default the brand follows the company's active `CompanyTheme`. A
surface can **pin** a different theme via `brandThemeId` — useful when
the customer portal has a calmer, lighter palette than the energetic
admin panel. `BrandContext` reads `surface.brandThemeId` first; if null
it falls back to `/api/auth/brand` (which returns the active theme).

## Adding a new surface from the UI

Until the Surfaces Editor screen ships, create surfaces via the
auto-generated `/api/v1/surfaces` CRUD endpoints (every model gets
these for free — see [VIEW_TYPES.md](../../../packages/core/src/view/VIEW_TYPES.md)).

```sh
curl -X POST http://localhost:3000/api/v1/surfaces \
  -H 'Authorization: Bearer <admin-token>' \
  -H 'Content-Type: application/json' \
  -d '{
    "key": "portal",
    "label": "Customer Portal",
    "host": "portal.acme.com",
    "pathPrefix": "/portal",
    "isDefault": false,
    "authConfig": { "provider": "magic_link", "allowSignup": true },
    "allowedMenuPatterns": ["portal/*"],
    "allowedPersonas": ["customer"],
    "status": "active"
  }'
```

## What's NOT in this slice

These plug onto Surfaces but ship later:

- **Surfaces Editor** — a no-code admin screen to CRUD surfaces, drag
  the brand picker, drop in login/onboarding template, preview.
- **Tenant Provisioning UI** — wizard that creates a tenant DB, runs
  migrations, seeds, then spins up an `admin` + `portal` surface for it.
- **Auth provider plugins** — pluggable `authConfig.provider` handlers
  (OAuth, SAML, magic-link, SSO). Today only `local` is wired.
- **Surface switcher** — let admin users hop between surfaces from a
  top-bar dropdown (uses `useSurface().list()`).
