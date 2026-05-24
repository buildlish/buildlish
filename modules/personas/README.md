# @buildlish/module-personas

Tenant-defined audience layer. Personas drive shell selection, menu
visibility, view overrides, API field shape, and subdomain / custom-
domain hosting — all from pure data with **zero hardcoded audiences in
core**.

See [`DESIGN.md`](./DESIGN.md) for the architecture rationale.

## What's in this module

| Piece | Purpose |
| --- | --- |
| `Persona` model | The audience definition (code, matchRules, shellCode, subdomain, priority) |
| `PersonaDomain` model | Custom domains bound to a persona, with DNS verification + TLS lifecycle |
| `PersonaResolver` service | Walks personas in priority order, returns the first match via DomainEngine |
| `seed()` | One-shot bootstrap that creates a single "Owner" persona only when zero exist |

## Quick start (operator)

1. Boot the gateway. On a fresh install the seed creates one persona
   called **Owner** that matches `user.type = 'admin'` and points at the
   `admin` shell registered by `@buildlish/module-web`.
2. Open **Personas** in the admin app launcher and add more audiences:
   *Sales Manager*, *Customer*, *Vendor*, *Technician*, whatever your
   business needs.
3. Optional: give a persona a `subdomain` to force-bind it on that
   host. e.g. `subdomain: 'customers'` → visitors of
   `customers.acme.buildlish.com` always see the customer shell.
4. Optional: add `PersonaDomain` rows to serve a persona on your own
   FQDN. e.g. `dealer-portal.acmemotors.com` → tenant=acme, persona=dealer.

## Quick start (module author)

To ship a new shell for some audience, register it from your module on
frontend boot:

```ts
import { PersonaShellRegistry } from '@/core/personas/PersonaShellRegistry'
import { KioskShell } from './KioskShell'

PersonaShellRegistry.register('kiosk', {
  component: KioskShell,
  description: 'Read-only single-screen layout for in-store tablets',
})
```

Then declare a default persona row in your module's `data/personas.ts`
seed so a tenant gets a starter row when your module installs:

```ts
export default {
  model: 'personas',
  noupdate: true,
  records: [{
    xmlid: 'mymodule.persona_kiosk',
    code: 'kiosk',
    name: 'Kiosk',
    matchRules: [['user.type', '=', 'kiosk']],
    shellCode: 'kiosk',
    priority: 500,
  }],
}
```

Nothing in core knows what 'kiosk' means — it's just a string that
links the row to the registry entry.
