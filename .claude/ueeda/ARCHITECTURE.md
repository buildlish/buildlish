# Ueeda — Architecture

Saudi automotive ERP, implemented as a single Buildlish umbrella with
flat submodules under `./modules/`. Domain grouping is encoded in the
submodule **code prefix** (`fleet_`, `rental_`, `sales_`, `saudi_`,
`pay_`) and in the `domain` field of each submodule manifest.

## Submodules by domain

### Fleet
- `ueeda.fleet_vehicles` — The Vehicle entity — VIN, plate, status, lifecycle, location, ownership.
- `ueeda.fleet_catalog` — Vehicle catalog — brand → model → trim → year hierarchy with specs and images.
- `ueeda.fleet_parts` — Spare-parts catalog — OEM/aftermarket, supersession chains, fitment.
- `ueeda.fleet_inspection` — Inspection forms — pre-rental, post-service, annual periodic.
- `ueeda.fleet_accidents` — Accident reports, photos, Najm linkage, claim status.
- `ueeda.fleet_warranty` — Warranty terms, claims, manufacturer recall tracking.
- `ueeda.fleet_registration` — Istimara renewals, plate transfers, Elm/Absher integration.
- `ueeda.fleet_violations` — Traffic fines (Muroor), driver attribution, payment status.
- `ueeda.fleet_telemetry` — IoT/GPS device raw event ingest and normalization.
- `ueeda.fleet_tracking` — Geofences, trips, live location aggregated from telemetry.
- `ueeda.fleet_fuel` — Fuel cards, refueling logs, consumption analytics.
- `ueeda.fleet_service` — Workshop job orders — labor, parts consumption, invoicing.
- `ueeda.fleet_service_packages` — Prepaid service plans (e.g. 5-year / 100k km bundle).

### Rental
- `ueeda.rental_b2c` — B2C short-term rental contracts, returns, extensions, damage.
- `ueeda.rental_b2b` — Corporate / fleet-lease agreements with billing cycles.
- `ueeda.rental_booking` — Reservations, availability calendar, channel manager.
- `ueeda.rental_allocation` — Vehicle ↔ contract matching engine; swap logic.
- `ueeda.rental_pricing` — Rate cards (daily / weekly / monthly), seasons, discounts, surge.

### Sales
- `ueeda.sales_showroom` — Showroom inventory and walk-in deal pipeline.
- `ueeda.sales_dealer_network` — Authorized dealer hierarchy, allocations, performance scoreboards.
- `ueeda.sales_commission` — Sales commission schemes and payout calculation.
- `ueeda.sales_trade_in` — Trade-in valuation, refurbishment pipeline, resale.
- `ueeda.sales_customer_insurance` — Customer insurance quoting, policy management, renewals.
- `ueeda.sales_loyalty` — Points, tiers, redemption catalog.
- `ueeda.sales_collections` — AR follow-up, dunning ladders, legal escalation.
- `ueeda.sales_b2b_portal` — B2B customer self-service portal — fleet view, invoices, support.

### Saudi government
- `ueeda.saudi_zatca` — ZATCA Phase 2 (Fatoora) — XML build, hash, QR, CSID, clearance/reporting API.
- `ueeda.saudi_wathq` — Commercial registry (CR) verification and enrichment.
- `ueeda.saudi_yakeen` — National ID / Iqama identity verification.
- `ueeda.saudi_elm` — Saudi government services bus — Absher, Etimad, plate services.
- `ueeda.saudi_tameeni` — Insurance aggregator API — quote comparison.
- `ueeda.saudi_najm` — Najm accident reporting and insurance claim integration.
- `ueeda.saudi_tajeer` — Tajeer rental-platform integration (mandatory for SA rental cos).
- `ueeda.saudi_taam` — Taam — placeholder integration; scope TBD.

### Payments
- `ueeda.pay_tabby` — Tabby BNPL adapter — split-payment checkout.
- `ueeda.pay_tamara` — Tamara BNPL adapter — split-payment checkout.
- `ueeda.pay_ottu` — Ottu payment-aggregator adapter.

## Reuse policy

Ueeda never duplicates a generic Buildlish module. It depends on:
`base`, `contacts`, `accounting`, `invoicing`, `products`, `hrms`, `crm`,
`portal`, `assets` — all owned by Buildlish core.

## Phased roadmap

See `/Users/syedyahya/buildlish/UEEDA_PLAN.md`.
