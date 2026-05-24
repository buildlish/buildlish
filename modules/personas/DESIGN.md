# Personas — the audience layer

> A pure-data, tenant-scoped audience system. No hardcoded admin / portal /
> kiosk in core code. Personas are rows; shells are registered by modules.

## Why this exists

Every multi-tenant platform eventually ships some form of "external user"
mode (Odoo Portal, ERPNext Workspaces, Salesforce Profiles, Microsoft
Dataverse App Modules, Airtable Interfaces). All of them hardcode the
audience taxonomy into the platform, then layer permissions over it.

Buildlish flips it: **the taxonomy is data**. Tenants invent their own
audiences (Sales Manager · Dealer Customer · Service Technician · Field
Auditor · Vendor Rep · Patient · Lawyer · Branch Director · …) without
touching the codebase. Each persona is a row that says *"when a user
matches these criteria, render them inside this shell with this menu/
view set, optionally on this subdomain or custom domain."*

Every layer respects the same persona code:

```
login
  → PersonaResolver.resolveForUser(user)   // walks personas by priority
  → JWT { …user, persona: 'sales_manager' }
frontend mount
  → PersonaShellRegistry.get(persona.shellCode)
  → render that shell
  → Menu fetch filtered by persona
  → every <View> calls ComponentRegistry.resolve(key, { model, persona })
  → persona-scoped overrides win over defaults
API
  → apiAuthenticate puts req.persona on the request
  → FieldSecurity + RecordRule resolution can branch by persona
hosting
  → custom subdomain or custom domain force-binds the persona
```

## Model

### `personas`

| Field | Type | Purpose |
| --- | --- | --- |
| `id` | uuid PK | |
| `tenantId` | uuid | Tenant scope; one tenant's "Sales Manager" never leaks to another. |
| `code` | string, unique-per-tenant | Stable identifier referenced by Menu / ComponentRegistry / Shell registry. |
| `name` | string | Human label. |
| `description` | text | |
| `parentCode` | string nullable | Cascade — this persona inherits matchRules + view overrides from its parent. |
| `matchRules` | jsonb | Buildlish Domain expression over a synthetic `user_context` view. `[['user.type','=','customer']]` or composable AND/OR/NOT. |
| `shellCode` | string | Looks up a shell from PersonaShellRegistry. If no shell is registered under that code at runtime, user lands in the diagnostic shell. |
| `defaultRoute` | string | Where the user lands on login. |
| `subdomain` | string nullable | Optional dedicated subdomain. `customers` → `customers.{tenant}.buildlish.com` force-binds this persona for visitors. |
| `priority` | integer | Lower = checked first. Ties broken by `code` lexicographically. |
| `isActive` | boolean | |
| `metadata` | jsonb | Per-persona free-form (branding, theme overrides, …). |

### `persona_domains`

| Field | Type | Purpose |
| --- | --- | --- |
| `id` | uuid PK | |
| `tenantId` | uuid | |
| `personaId` | uuid FK | The persona this domain serves. |
| `domain` | string, unique globally | Fully-qualified host name, e.g. `dealer-portal.acmemotors.com`. |
| `status` | enum (`pending` · `verifying` · `active` · `failed`) | DNS / TLS provisioning state. |
| `verificationToken` | string | TXT record value the operator must publish. |
| `tlsManagedBy` | enum (`platform` · `external`) | Either we provision ACME, or the operator terminates TLS themselves. |
| `redirectApex` | boolean | If true, naked apex `acmemotors.com` 301s to `dealer-portal.acmemotors.com`. |

## Hosting & subdomain routing

Five host-pattern tiers, handled by `buildlish-platform/middleware.ts`:

```
buildlish.com                              → marketing
www.buildlish.com                          → marketing
login.buildlish.com                        → auth (/login, /signup, /welcome)
{tenant}.buildlish.com                     → tenant root; persona resolved
                                             from user's match rules
{personaSub}.{tenant}.buildlish.com        → tenant root, FORCE-bind this
                                             persona's shell regardless of
                                             whether the logged-in user
                                             would otherwise resolve to it
{custom.domain.tld}                        → look up in persona_domains;
                                             route to (tenant, persona)
```

The force-bind for tiers 4 and 5 is what lets a single tenant ship
multiple parallel front-ends (an Owners portal AND a Customers portal AND
a Vendors portal) on different hosts that all hit the same gateway.

A user logged in at `customers.acme.buildlish.com` who would normally
resolve as `sales_manager` is **shown the customer shell here**, but
their session token still carries their real persona — so if they
navigate back to `acme.buildlish.com` they're back in their manager
shell. Force-bind is per-request, not per-session.

## Resolution rules

1. Personas filtered by `tenantId` AND `isActive=true`.
2. Sorted by `priority ASC, code ASC`.
3. For each persona, evaluate `matchRules` against the `user_context`
   projection via DomainEngine. First match wins.
4. If `parentCode` is set, the resolved persona's view-override map is
   the union of *its* registry entries and the parent chain's
   (cascade — child wins per-key).
5. **No silent fallback.** If nothing matches, the resolver returns
   `null`; the frontend renders a diagnostic shell that says
   *"You don't have a persona assigned in this workspace. Ask an
   administrator."* Operators can always add a catch-all persona with
   priority 9999 + matchRules `[]` if they want a default.

## Bootstrap behavior

On first install, `personas` module's `seed()`:

1. Counts existing personas. If `> 0`, returns immediately.
2. Inserts ONE persona named `Owner` (operators can rename) with:
   - `matchRules = [['user.type','=','admin']]`
   - `shellCode = 'admin'` (which `web` module registered)
   - `priority = 100`
3. Writes an audit row explaining "this row was auto-created on first
   install because no personas existed."

Nothing else is hardcoded. Adding new personas after that is operator-
driven.

## What modules ship

Modules can declare in their `manifest.json`:

```json
{
  "provides": {
    "shells": [
      { "code": "portal", "name": "Customer Portal", "registers": "registerPortalShell" }
    ],
    "personas": [
      { "code": "vendor_rep", "name": "Vendor Rep", "matchRules": [["user.type","=","vendor"]], "shellCode": "portal", "priority": 200 }
    ]
  }
}
```

The `personas` rows ship as seed data (`noupdate: true`), so operators
can rename / disable them. The `shells` registrations are pure code
plug-ins via the runtime registry.

## What this beats

| | Their model | Persona system |
| --- | --- | --- |
| Salesforce Profiles + Permission Sets + Apps | Closest analog; bloated; can't compose shells; new shell types require dev tools | Pure data + module-registered shells + cascade |
| Microsoft Dataverse App Modules | Module-per-audience; rigid | One personas table; N shells; tenant-customizable |
| Odoo Portal | Single hardcoded Portal group | N user-defined personas |
| ERPNext Workspaces | One workspace per role | Per-persona view override layered over the same workspace |
| Airtable Interfaces | Page-level; doesn't drive API shape or auth | Layered across UI + API + RecordRules |
| ClickUp / Notion shareable views | View-level public links | Auth-rooted persona; per-tenant; subdomain-routable |

Nothing on the market gives you all of: zero-hardcode, tenant-defined,
domain-routable, cascade-inheritable, layer-spanning audience.
