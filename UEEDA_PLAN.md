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
service, and Saudi-government compliance — as **one Buildlish umbrella
module** (`modules/ueeda/`) with flat submodules, rather than on top of
ERPNext.

The legacy Frappe project at `Desktop/Yahya/Ueeda/ueeda-erp/` is the
**reference spec**: its ~60 `ueeda_*` modules define the surface area we
need to cover. The work here is to re-express that surface area on Buildlish.

---

## 1. Structure: one umbrella, flat submodules

Ueeda lives as a **single umbrella** at `modules/ueeda/` (parallel to
`modules/hrms/`, `modules/operations/`). Submodules sit flat under
`modules/ueeda/modules/` — no nested umbrellas. Each submodule code
carries a **domain prefix** so grouping is preserved without folder
nesting:

```
modules/ueeda/
  manifest.json          { submodules: true }
  package.json           @buildlish/module-ueeda
  index.ts               UeedaModule (umbrella, no models/APIs)
  ARCHITECTURE.md
  modules/
    fleet_vehicles/      ueeda.fleet_vehicles
    fleet_catalog/       ueeda.fleet_catalog
    …
    rental_b2c/          ueeda.rental_b2c
    …
    sales_showroom/      ueeda.sales_showroom
    …
    saudi_zatca/         ueeda.saudi_zatca
    …
    pay_tabby/           ueeda.pay_tabby
    …
```

This matches the `hrms` umbrella pattern (one parent with `submodules: true`,
short submodule names underneath). Domain identity is carried in:
- the **code prefix** (`fleet_`, `rental_`, `sales_`, `saudi_`, `pay_`)
- the manifest `domain` field
- the menu tree (grouped under domain headings)

---

## 2. Reuse policy

Ueeda **never duplicates** a generic Buildlish module. It depends on:

| Buildlish module | Replaces in Frappe project |
| --- | --- |
| `base` | `ueeda_core`, `ueeda_settings` (partial) |
| `contacts` | customer/vendor/driver records |
| `accounting` | `ueeda_accounting`, `ueeda_finance` |
| `invoicing` | invoicing primitives (extended by `ueeda.saudi_zatca`) |
| `products` | base SKU/variant primitives (extended by `fleet_catalog` and `fleet_parts`) |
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

Saudi-tenant defaults (timezone, SAR currency, VAT 15%, Hijri toggle,
RTL Arabic) live inside the umbrella's `index.ts` initialization — not as
a separate root module.

---

## 3. Submodule inventory (37)

### Fleet — 13 submodules (`fleet_*`)
| Code | Purpose |
| --- | --- |
| `fleet_vehicles` | The Vehicle entity — VIN, plate, status, lifecycle, location, ownership |
| `fleet_catalog` | Brand → Model → Trim → Year hierarchy with specs and images |
| `fleet_parts` | Spare parts catalog — OEM/aftermarket, supersession, fitment |
| `fleet_inspection` | Pre-rental / post-service / annual periodic inspection forms |
| `fleet_accidents` | Accident reports, photos, Najm linkage, claim status |
| `fleet_warranty` | Warranty terms, claims, manufacturer recall tracking |
| `fleet_registration` | Istimara renewals, plate transfers, Elm integration |
| `fleet_violations` | Traffic fines (Muroor), driver attribution, payment status |
| `fleet_telemetry` | IoT/GPS device raw event ingest |
| `fleet_tracking` | Geofences, trips, live location aggregated from telemetry |
| `fleet_fuel` | Fuel cards, refueling logs, consumption analytics |
| `fleet_service` | Workshop job orders — labor, parts, billing |
| `fleet_service_packages` | Prepaid service plans (5-yr / 100k km bundles) |

### Rental — 5 submodules (`rental_*`)
| Code | Purpose |
| --- | --- |
| `rental_b2c` | B2C short-term rental contracts |
| `rental_b2b` | Corporate / fleet-lease agreements |
| `rental_booking` | Reservations, availability calendar, channel manager |
| `rental_allocation` | Vehicle ↔ contract matching engine, swaps |
| `rental_pricing` | Rate cards, seasons, discounts, surge |

### Sales — 8 submodules (`sales_*`)
| Code | Purpose |
| --- | --- |
| `sales_showroom` | Showroom inventory, walk-in deals |
| `sales_dealer_network` | Authorized dealer hierarchy, allocations, scoreboards |
| `sales_commission` | Sales commission schemes, payout calc |
| `sales_trade_in` | Trade-in valuation, refurb pipeline, resale |
| `sales_customer_insurance` | Customer insurance quoting, policy management |
| `sales_loyalty` | Points, tiers, redemption catalog |
| `sales_collections` | AR follow-up, dunning, legal escalation |
| `sales_b2b_portal` | B2B customer self-service portal |

### Saudi government — 8 submodules (`saudi_*`)
| Code | Purpose |
| --- | --- |
| `saudi_zatca` | E-invoicing Phase 2 (Fatoora) — XML, QR, CSID, clearance |
| `saudi_wathq` | Commercial registry verification (CR lookup) |
| `saudi_yakeen` | National ID / Iqama verification |
| `saudi_elm` | Saudi government services bus |
| `saudi_tameeni` | Insurance aggregator API |
| `saudi_najm` | Accident reporting & insurance claims |
| `saudi_tajeer` | Rental gov platform (mandatory for SA rental cos) |
| `saudi_taam` | Placeholder; scope TBD |

### Payments — 3 submodules (`pay_*`)
| Code | Purpose |
| --- | --- |
| `pay_tabby` | Tabby BNPL adapter |
| `pay_tamara` | Tamara BNPL adapter |
| `pay_ottu` | Ottu payment aggregator |

---

## 4. Module dependency graph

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
                            │       ueeda (umbrella)         │
                            └──────────────┬─────────────────┘
                                           │
   ┌────────────┬─────────────┬────────────┼─────────────┬─────────────┐
   ▼            ▼             ▼            ▼             ▼             ▼
 fleet_*     rental_*       sales_*      saudi_*       pay_*    (extends crm/hrms)
```

Cross-cutting rules:

1. `saudi_*` is a **horizontal compliance layer** — extends `invoicing`
   (ZATCA stamps every invoice), `contacts` (Wathq, Yakeen enrich
   identity), and `fleet_registration` (Elm/Absher).
2. `pay_*` extends `invoicing` with provider adapters — never bypasses
   the accounting engine.
3. `rental_*` and `sales_*` both depend on `fleet_vehicles` (a contract
   or a deal quotes a real vehicle).
4. `fleet_service` consumes `fleet_parts` (parts deducted on workshop jobs)
   and `hrms.employees` (technicians).

---

## 5. Folder convention

Every submodule mirrors the existing `modules/hrms/modules/employees/` layout:

```
modules/ueeda/modules/<sub>/
  manifest.json          # name, code, domain, deps, models[], app icon/color/seq
  package.json           # @buildlish/module-ueeda-<sub>
  index.ts               # Module class: initialize / generateApis / seed
  models/
    index.ts             # registerXxxModels()
    <Entity>.model.ts    # @Model decorator + schema
  views/
    index.ts             # ViewDefinition[]
    <entity>.views.ts
  menus/
    index.ts             # MenuDefinition[]
  data/                  # demo/seed data (optional)
  i18n/
    en_US.ts
    ar_SA.ts             # mandatory — Ueeda is Arabic-first
```

---

## 6. Build phases

### Phase 0 — Scaffold (today, done)
- 1 umbrella + 37 submodules created with template files.
- Module loader recognises `ueeda` and all submodules.

### Phase 1 — Foundation (weeks 1–4)
1. `ueeda` umbrella init: Saudi defaults (timezone, SAR, VAT 15%, Hijri,
   RTL Arabic locale).
2. `fleet_vehicles` + `fleet_catalog`: the Vehicle model and its
   brand/model/trim taxonomy — unlocks every other submodule.
3. `saudi_zatca`: e-invoicing extension to `invoicing` — must work
   before any invoice goes out.
4. `saudi_wathq` + `saudi_yakeen`: identity verification for customer
   onboarding (required for rental).

### Phase 2 — Revenue paths (weeks 5–12)
- `sales_showroom` + `sales_commission` — minimum viable car sales.
- `rental_b2c` + `rental_booking` + `rental_allocation` + `rental_pricing`
  — minimum viable rental.
- `pay_tabby`, `pay_tamara`, `pay_ottu` — checkout integration.
- `fleet_service` + `fleet_parts` — workshop billing.

### Phase 3 — Compliance & ops depth (weeks 13–20)
- `fleet_registration`, `fleet_violations`, `fleet_inspection`, `fleet_warranty`.
- `saudi_najm`, `saudi_tameeni`, `saudi_elm`, `saudi_tajeer`.
- `fleet_telemetry` + `fleet_tracking` + `fleet_fuel` (depends on IoT
  device choices).

### Phase 4 — Growth modules (weeks 21+)
- `rental_b2b`, `sales_dealer_network`, `sales_b2b_portal`.
- `sales_loyalty`, `sales_collections`, `sales_trade_in`,
  `sales_customer_insurance`.

---

## 7. Decisions still open

- **Vehicle as Product or separate?** — Decision: **separate** model
  (`Vehicle` lives in `fleet_vehicles`). A vehicle is serialised, has
  VIN/plate/odometer/lifecycle — not a stock SKU. The vehicle *catalog*
  (make/model/trim) maps to `buildlish/products` via FK to a `Product`
  template.
- **Multi-tenant model** — Each Saudi business is one tenant; dealer
  network nested under tenant. Use Buildlish's `tenant_id` row-isolation.
- **Hijri dates** — Stored as Gregorian in DB, displayed as Hijri via UI
  toggle from `ueeda` umbrella settings. No dual columns.
- **Arabic-first UX** — RTL default; `ar_SA.ts` translation file is
  mandatory in every submodule before merging.
- **`saudi_zatca` vs `accounting-einvoicing`** — Buildlish now ships an
  `accounting-einvoicing` module. Decide whether `saudi_zatca` extends
  it (Saudi-specific provider/cert handling) or replaces it (full
  Phase-2 stack lives in `saudi_zatca`). Default: **extend**.

---

## 8. What this plan does NOT cover

- The `ueeda-web` Next.js front-end stays a separate workspace. It
  consumes Buildlish APIs. No code moves between repos here.
- Migration of any production data from the Frappe project — out of scope
  until Phase 2 ships and we have a target schema to migrate into.
- Customer mobile app — handled by `modules/mobile` in Buildlish (Expo),
  not Ueeda-specific yet.
