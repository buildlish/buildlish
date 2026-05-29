---
name: Ueeda on Buildlish — Strategic Plan
status: draft
owner: Yahya
target: Saudi Automotive ERP (Sales, Rental, Service, Fleet) on Buildlish
date: 2026-05-28
---

# Ueeda on Buildlish

This document captures the plan for building **Ueeda** — a Saudi automotive
ERP covering vehicle sales, B2C/B2B rental, fleet operations, workshop
service, and Saudi-government compliance — as a set of **Buildlish modules**
rather than on top of ERPNext.

The legacy Frappe project at `Desktop/Yahya/Ueeda/ueeda-erp/` is the
**reference spec**: its ~60 `ueeda_*` modules define the surface area we
need to cover. The work here is to re-express that surface area on Buildlish.

---

## 1. Strategy: reuse the platform, build only what's Ueeda

Buildlish already ships generic business modules. **Ueeda must not
duplicate any of them.** Instead, Ueeda layers automotive + Saudi-specific
domain knowledge on top of what Buildlish gives us.

### Reused as-is from Buildlish core

| Buildlish module | Replaces in Frappe project |
| --- | --- |
| `base` | `ueeda_core`, `ueeda_settings` (partial) |
| `contacts` | customer/vendor/driver records |
| `accounting` | `ueeda_accounting`, `ueeda_finance` |
| `invoicing` | invoicing primitives (extended by `ueeda_saudi/zatca`) |
| `products` | base SKU/variant primitives (extended by `ueeda_fleet/catalog` and `ueeda_fleet/parts`) |
| `assets` | `ueeda_assets` |
| `hrms` (+ submodules) | `ueeda_hr` |
| `crm` | `ueeda_crm` |
| `mail` | `ueeda_discuss` |
| `notification` / `notify` | `ueeda_notifications` |
| `workflow` | `ueeda_workflow` |
| `reporting` | `ueeda_reports` |
| `portal` | `ueeda_portal` (base) |
| `integrations` / `webhook` | `ueeda_api`, `ueeda_firebase` (base) |
| `website` / `blog` | marketing surface |
| `audit`, `customization`, `cron`, `queue`, `monitor` | ops primitives |

### Built new (Ueeda-specific umbrellas)

Everything below is automotive- or Saudi-specific and does **not** exist in
generic Buildlish.

| Umbrella | Covers |
| --- | --- |
| `ueeda` | Brand identity, tenant onboarding for Saudi auto businesses, shared settings |
| `ueeda_fleet` | Vehicles, vehicle catalog, parts, service, inspection, accidents, warranty, registration, violations, telemetry, tracking, fuel |
| `ueeda_rental` | B2C rental, B2B rental, booking, allocation, pricing |
| `ueeda_sales` | Showroom, dealer network, commission, trade-in, customer insurance, loyalty, collections, B2B portal |
| `ueeda_saudi` | ZATCA e-invoicing (Fatoora), Wathq, Yakeen, Elm, Tameeni, Najm, Tajeer, Taam |
| `ueeda_pay` | Tabby, Tamara, Ottu (regional payment gateways) |

That's **6 umbrellas, ~37 submodules**, all namespaced (`ueeda_fleet.vehicles`,
`ueeda_saudi.zatca`, etc.) following the `hrms` / `operations` pattern.

---

## 2. Module dependency graph

```
                      ┌──────────────────┐
                      │  buildlish/base  │
                      └────────┬─────────┘
                               │
            ┌──────────────────┼──────────────────┬──────────────┐
            ▼                  ▼                  ▼              ▼
       contacts          accounting          invoicing       products
            │                  │                  │              │
            └──────────────────┴────────┬─────────┴──────┬───────┘
                                        ▼                ▼
                            ┌────────────────────────────────┐
                            │            ueeda               │  (root, identity)
                            └──────────────┬─────────────────┘
                                           │
   ┌────────────┬─────────────┬────────────┼─────────────┬─────────────┐
   ▼            ▼             ▼            ▼             ▼             ▼
ueeda_fleet  ueeda_rental  ueeda_sales  ueeda_saudi   ueeda_pay   (extends crm/hrms)
                  │             │            │             │
                  └─────────────┴────────────┴─────────────┘
                          (cross-cutting deps)
```

Key cross-cutting rules:

1. `ueeda_saudi` is a **horizontal compliance layer** — extends `invoicing`
   (ZATCA stamps every invoice), `contacts` (Wathq enriches commercial
   registrations, Yakeen verifies national IDs), and `ueeda_fleet/registration`
   (Elm/Absher integrations).
2. `ueeda_pay` extends `invoicing` with provider adapters — never bypasses
   the accounting engine.
3. `ueeda_rental` and `ueeda_sales` both depend on `ueeda_fleet.vehicles`
   (a rental contract or a sales deal both quote a real vehicle).
4. `ueeda_fleet.service` consumes `ueeda_fleet.parts` (workshop jobs deduct
   parts) and `hrms.employees` (technicians).

---

## 3. Submodule inventory (37)

### ueeda (root, no submodules)
Identity, branding, Saudi-tenant onboarding flow, shared enums.

### ueeda_fleet (13 submodules)
| Code | Purpose |
| --- | --- |
| `vehicles` | The Vehicle model — VIN, plate, status, location, owner |
| `catalog` | Brand → Model → Trim → Year hierarchy; specs; images |
| `parts` | Spare parts catalog, OEM/aftermarket, supersession |
| `inspection` | Pre-rental / post-service / annual inspection forms |
| `accidents` | Accident reports, photos, Najm integration |
| `warranty` | Warranty terms, claims, manufacturer recall tracking |
| `registration` | Istimara renewals, plate transfers, Elm integration |
| `violations` | Traffic fines (Muroor), driver attribution |
| `telemetry` | IoT/GPS device feeds, raw event ingest |
| `tracking` | Geofencing, trip aggregation, live location |
| `fuel` | Fuel cards, refueling logs, consumption analytics |
| `service` | Workshop job orders, labor, parts, billing |
| `service_packages` | Pre-paid service plans (5-year/100k km, etc.) |

### ueeda_rental (5 submodules)
| Code | Purpose |
| --- | --- |
| `rental` | B2C short-term rental contracts |
| `rental_b2b` | Corporate / fleet-lease agreements |
| `booking` | Reservations, availability, channel manager |
| `allocation` | Vehicle ↔ contract matching engine |
| `pricing` | Daily/weekly/monthly rate cards, seasons, discounts |

### ueeda_sales (8 submodules)
| Code | Purpose |
| --- | --- |
| `showroom` | Showroom inventory, walk-in deals |
| `dealer_network` | Authorized dealer hierarchy, allocations, performance |
| `commission` | Sales commission schemes, payout calc |
| `trade_in` | Trade-in valuation, refurb pipeline |
| `insurance` | Customer insurance quoting, policy management |
| `loyalty` | Points, tiers, redemption |
| `collections` | AR follow-up, dunning, legal escalation |
| `b2b_portal` | B2B customer self-service portal extensions |

### ueeda_saudi (8 submodules)
| Code | Purpose |
| --- | --- |
| `zatca` | E-invoicing Phase 2 (Fatoora) — XML, QR, CSID, clearance/reporting |
| `wathq` | Commercial registry verification (CR lookup) |
| `yakeen` | National ID / Iqama verification |
| `elm` | Saudi government services bus |
| `tameeni` | Insurance aggregator API |
| `najm` | Accident reporting & insurance claims |
| `tajeer` | Rental gov platform (mandatory for rental cos) |
| `taam` | Food/voucher (skip if not in scope — placeholder) |

### ueeda_pay (3 submodules)
| Code | Purpose |
| --- | --- |
| `tabby` | BNPL adapter |
| `tamara` | BNPL adapter |
| `ottu` | Payment aggregator |

---

## 4. Folder convention

Every submodule follows the standard Buildlish layout (mirrors `modules/contacts/`):

```
ueeda_<umbrella>/modules/<submodule>/
  manifest.json          # name, code, deps, models[], app icon/color/sequence
  package.json           # @buildlish/module-<umbrella>-<submodule>
  index.ts               # Module class: initialize / generateApis / seed
  models/
    index.ts             # registerXxxModels()
    <Entity>.model.ts    # @Model decorator + schema
  views/
    index.ts
    <entity>.views.ts    # list / form / kanban / calendar definitions
  menus/
    index.ts             # MenuDefinition[]
  data/                  # demo/seed data (optional)
  i18n/
    en_US.ts
    ar_SA.ts             # mandatory — Ueeda is Arabic-first
```

Each umbrella root has:

```
ueeda_<umbrella>/
  manifest.json          # { submodules: true }
  package.json
  index.ts               # umbrella class — no models, no APIs
  ARCHITECTURE.md        # the integration story for this domain
  modules/               # submodules live here
```

---

## 5. Build phases

### Phase 0 — Scaffold (today)
- Write this plan.
- Create all 6 umbrellas + 37 submodule folders with template files.
- No production logic yet. Goal: structure is in place, `pnpm install` works,
  module loader recognises every module.

### Phase 1 — Foundation (weeks 1–4)
1. `ueeda` root: tenant onboarding, Saudi defaults (timezone, currency SAR,
   VAT 15%, Hijri toggle, RTL Arabic locale).
2. `ueeda_fleet.vehicles` + `ueeda_fleet.catalog`: the Vehicle model and
   its brand/model/trim taxonomy — this unlocks every other module.
3. `ueeda_saudi.zatca`: e-invoicing extension to `invoicing` — must work
   before any invoice goes out the door.
4. `ueeda_saudi.wathq` + `ueeda_saudi.yakeen`: identity verification for
   customer onboarding (required for rental).

### Phase 2 — Revenue paths (weeks 5–12)
- `ueeda_sales` umbrella — showroom + commission lets us sell cars.
- `ueeda_rental.rental` + `booking` + `allocation` + `pricing` — minimum
  viable rental.
- `ueeda_pay` adapters (Tabby, Tamara, Ottu) — checkout integration.
- `ueeda_fleet.service` + `parts` — workshop billing.

### Phase 3 — Compliance & ops depth (weeks 13–20)
- `ueeda_fleet.registration`, `violations`, `inspection`, `warranty`.
- `ueeda_saudi.najm`, `tameeni`, `elm`, `tajeer`.
- `ueeda_fleet.telemetry` + `tracking` + `fuel` (depends on IoT device choices).

### Phase 4 — Growth modules (weeks 21+)
- `ueeda_rental.rental_b2b`, `ueeda_sales.dealer_network`, `b2b_portal`.
- `ueeda_sales.loyalty`, `collections`, `trade_in`, `insurance`.

---

## 6. Decisions still open

- **Vehicle as Product or separate?** — Decision: **separate** model
  (`Vehicle` lives in `ueeda_fleet.vehicles`). A vehicle is serialised, has
  VIN/plate/odometer/lifecycle — not a stock SKU. The vehicle *catalog* (make
  /model/trim) maps to `buildlish/products` via FK to a `Product` template.
- **Multi-tenant model** — Each Saudi business is one tenant; dealer
  network nested under tenant. Use Buildlish's `tenant_id` row-isolation.
- **Hijri dates** — Stored as Gregorian in DB, displayed as Hijri via UI
  toggle from `ueeda` root settings. Avoid dual columns.
- **Arabic-first UX** — RTL default; `ar_SA.ts` translation file is
  mandatory in every submodule before merging.

---

## 7. What this plan does NOT cover

- The `ueeda-web` Next.js front-end stays a separate workspace. It consumes
  Buildlish APIs. No code moves between repos here.
- Migration of any production data from the Frappe project — out of scope
  until Phase 2 ships and we have a target schema to migrate into.
- Customer mobile app — handled by `modules/mobile` in Buildlish (Expo),
  not Ueeda-specific yet.
