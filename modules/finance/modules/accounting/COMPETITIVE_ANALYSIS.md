# Buildlish Accounting — Competitive Positioning

Honest assessment against the systems we're competing with. Three sections:
**what each does well**, **where we already win**, and **what we need to
add to win across the board**.

---

## 1. Feature matrix

Legend: ✅ first-class · 🟡 partial · ❌ missing · ⭐ our specific edge

| Capability | Odoo 17 | ERPNext 15 | NetSuite | Xero | QuickBooks Online | **Buildlish** |
|---|---|---|---|---|---|---|
| **Chart of accounts** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ (4 templates seeded) |
| Multi-company | ✅ | ✅ | ✅ | 🟡 | 🟡 | ✅ |
| Multi-currency | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Multi-book (parallel GLs) | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ → roadmap |
| **Symbolic account purpose layer** | ❌ (XML refs) | ❌ (string codes) | 🟡 | ❌ | ❌ | ⭐ ✅ |
| Hierarchical accounts | ✅ | ✅ | ✅ | 🟡 | 🟡 | ✅ (materialised path) |
| Realtime running balance | 🟡 (cached) | 🟡 | ✅ | ✅ | ✅ | ⭐ ✅ (per-line refresh, no close needed) |
| **GL** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Multi-dim analytic dims | 🟡 (analytic accts) | 🟡 (cost centres) | ✅ (custom segments) | 🟡 | ❌ | ⭐ ✅ (8 hard dims + jsonb custom on every line) |
| Statistical accounts (KPIs in GL) | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ → roadmap |
| **Journals** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Sequence per journal | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Naming patterns per voucher | ✅ | ✅ | ✅ | 🟡 | 🟡 | ✅ |
| **Source documents** | | | | | | |
| Sales Invoice | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 → building now |
| Vendor Bill | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 → building now |
| Credit Note | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 → building now |
| Debit Note | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 → building now |
| Customer Payment | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 → building now |
| Vendor Payment | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 → building now |
| Payment with allocation widget | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 → building now |
| Recurring Invoice / Subscription billing | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | ❌ → roadmap |
| **Taxes** | | | | | | |
| Multi-rate, computed | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Tax groups (compound) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Fiscal Position (tax mapping per partner/country) | ✅ | ✅ | ✅ | 🟡 | 🟡 | 🟡 → building now |
| Withholding tax | ✅ | ✅ | ✅ | 🟡 | 🟡 | 🟡 (purpose ready) |
| VAT returns (per jurisdiction) | ✅ (per loc) | ✅ | ✅ | ✅ | ✅ | ❌ → roadmap |
| E-invoicing native (ZATCA / Peppol / FatturaPA) | ✅ (paid loc) | 🟡 | ✅ | 🟡 | 🟡 | ❌ → roadmap |
| 1099 reporting (US) | ✅ | 🟡 | ✅ | ✅ | ✅ | ❌ → roadmap |
| **Reconciliation** | | | | | | |
| Manual bank rec | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Bank rec models (auto-match rules) | ✅ | 🟡 | ✅ | ✅ | ✅ | 🟡 → building now |
| Bank feed live sync (Plaid/Yodlee) | 🟡 (paid loc) | ❌ | ✅ | ✅ | ✅ | ❌ → roadmap |
| AI bank matching | ❌ | ❌ | 🟡 | ✅ | ✅ | ⭐ → hooks in place, need impl |
| Statement import (CAMT.053/OFX/QFX/MT940) | ✅ | 🟡 | ✅ | ✅ | ✅ | ❌ → roadmap |
| **Period management** | | | | | | |
| Fiscal year / periods | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Period close checklist with workflow | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | ❌ → roadmap |
| Soft close (block past-dated postings) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Realtime numbers without close | 🟡 | 🟡 | ✅ | ✅ | ✅ | ⭐ ✅ |
| **Reports** | | | | | | |
| Balance Sheet | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 (composable via AccountType) |
| Income Statement | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 |
| Cash Flow Statement | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 |
| Trial Balance | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 |
| GL detail | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 |
| Aged Receivables / Payables | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 → via Reporting datasets |
| Cash flow forecast | 🟡 | ❌ | ✅ | ✅ | ✅ | ❌ → roadmap |
| Drill-down on every number | ✅ | 🟡 | ✅ | ✅ | ✅ | ⭐ → JSON-RPC drills built in |
| Drag-drop report builder | 🟡 | ❌ | ✅ | ❌ | ❌ | ⭐ ✅ (Reporting module) |
| PowerBI / Excel native export | 🟡 | ❌ | ✅ (ODBC) | ✅ | ✅ | ⭐ ✅ (OData + push) |
| **Operations integration** | | | | | | |
| Sale → AR auto-post | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| PO → GR/IR → AP (3-way match) | ✅ | ✅ | ✅ | 🟡 | 🟡 | ✅ |
| Inventory → COGS handoff | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Per-serial costing → COGS | 🟡 | 🟡 | ✅ | ❌ | ❌ | ⭐ ✅ (SLV + per_serial) |
| **Advanced** | | | | | | |
| Asset register + depreciation schedules | ✅ | ✅ | ✅ | ✅ | 🟡 | 🟡 → building now |
| Asset capitalization | 🟡 | ✅ | ✅ | 🟡 | ❌ | ❌ → roadmap |
| Budget + variance vs analytic | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 → building now |
| Revenue recognition (ASC 606) | 🟡 (paid) | 🟡 | ✅ | 🟡 | 🟡 | ❌ → roadmap |
| Lease accounting (ASC 842 / IFRS 16) | 🟡 | ❌ | ✅ | 🟡 | ❌ | ❌ → roadmap |
| Allocation schedules (overhead → cost centres) | 🟡 | 🟡 | ✅ | ❌ | ❌ | ❌ → roadmap |
| Intercompany journal w/ auto-balance | 🟡 (paid) | 🟡 | ✅ | ❌ | ❌ | 🟡 (federation core exists) |
| Real-time consolidation | 🟡 | ❌ | ✅ | ❌ | ❌ | ❌ → roadmap |
| FX revaluation engine | ✅ | 🟡 | ✅ | ✅ | ✅ | 🟡 (purposes ready) |
| Followup / Dunning automation | ✅ | 🟡 | ✅ | ✅ | 🟡 | 🟡 → building now |
| Customer / Supplier statements | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ → roadmap |
| **AI / Modern** | | | | | | |
| AI anomaly detection on entries | ❌ | ❌ | 🟡 | ❌ | 🟡 | ⭐ → hooks in schema, need agent |
| AI categorise bank txns | ❌ | ❌ | 🟡 | ✅ | ✅ | ⭐ → hooks in schema, need agent |
| Natural-language ledger queries | ❌ | ❌ | 🟡 | ❌ | ❌ | ⭐ ✅ via MCP server |
| OCR receipt capture | 🟡 (paid) | ❌ | ✅ | ✅ | ✅ | ❌ → roadmap |
| Mobile app | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 |
| **Architecture** | | | | | | |
| Event-driven posting | 🟡 | 🟡 | ✅ | ✅ | ✅ | ⭐ ✅ |
| Rule-based engine (extensible) | 🟡 | 🟡 | ✅ | ❌ | ❌ | ⭐ ✅ |
| Multi-tenant native | 🟡 | ✅ | ✅ | ✅ | ✅ | ⭐ ✅ |
| Federation (across services) | ❌ | ❌ | ❌ | ❌ | ❌ | ⭐ ✅ |
| Realtime UI (WebSocket) | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | ⭐ ✅ |

---

## 2. Where we already beat the market

1. **Symbolic AccountPurpose layer.** Posting rules say `'ar'`, `'cogs'`, `'output_tax'` — never CoA codes. Switch country/standard with zero code changes. Override per partner / per product category / per company / per currency. Odoo's XML-id mapping is the closest parallel, but it's still a 1:1 mapping per company; we get a 4-axis specificity ladder.

2. **Multi-dimensional GL by default.** Every JournalLine carries account + partner + project + department + branch + product variant + campaign + analytic + jsonb customDims. NetSuite needs paid "SuiteAnalytics segments". Xero/QuickBooks can't pivot on more than 2 axes.

3. **Realtime balances without close.** `Account.realtimeBalance` refreshes in the same transaction as the line. Reports read it directly. No nightly batch, no "is the period closed?" question. Most others cache and require a close to reconcile.

4. **Event-driven posting engine with idempotency.** Rules are pure functions over event payloads → balanced JournalEntries. Fingerprinted by `{rule, source}` so at-least-once events never double-post. Modules (payroll, manufacturing, projects) plug in rules with one call.

5. **Per-serial / per-lot costing into COGS.** SLV (Specific Lot Valuation) carries the exact landed cost of a high-value unit (e.g. a car) through to COGS. NetSuite does this; Xero/QuickBooks don't have the concept.

6. **Native multi-protocol exposure.** Every model + report is queryable via REST, GraphQL, SOAP, gRPC, JSON-RPC, OData, Power BI push — out of the box, no plugins.

7. **MCP-served ledger.** "Show me unusual journal entries from Q3" works natively via the existing MCP server; LLMs see accounting models as tools.

8. **Federation across legal entities.** Cross-service model proxy exists; an intercompany journal entry can post in two databases atomically. Nothing in the market does this cleanly.

---

## 3. Where we need to catch up (Phase 1 — critical)

Building these now in this turn:

| Model | Why critical |
|---|---|
| **Invoice + InvoiceLine** | Without sales invoices, the posting engine has nothing to listen to for revenue recognition outside SO flow. |
| **Bill + BillLine** | Same for vendor bills — drives AP + Input Tax. |
| **CreditNote + DebitNote** | Reversal-style documents — both partners use them and the posting flow differs (refund vs allowance). |
| **Payment + PaymentAllocation** | Customer/vendor payments with line-by-line allocation to invoices. Without this you can't reconcile AR/AP at the invoice level. |
| **PaymentTerm + PaymentScheduleLine** | Net 30, 2/10 net 30, 50% upfront + 50% in 30, milestone-based. Schedules drive due dates and dunning. |
| **FiscalPosition** | Tax mapping per customer/country (e.g. EU intra-community → 0% VAT with reverse charge). |
| **FollowupAction + FollowupLine** | Dunning automation — 30 days overdue → email reminder, 60 → phone, 90 → legal. |
| **ReconciliationModel** | Auto-match rules for bank statement lines (regex on description → account + partner). |

## 4. Phase 2 — parity with best-in-class

- **Asset + DepreciationSchedule** — fixed asset register + monthly depreciation posting
- **Budget + BudgetLine** — vs analytic, with variance reports
- **AllocationSchedule** — auto-distribute overhead across cost centres (NetSuite-killer)
- **RevenueRecognition** schedules — ASC 606 deferred → recognised by formula
- **Lease + LeaseSchedule** — IFRS 16 / ASC 842 ROU asset + liability
- **PeriodCloseChecklist** — workflow that gates the soft-close
- **ConsolidationRule** — multi-entity rollup with elim entries
- **FxRevaluationRun** — month-end unrealised gain/loss
- **CustomerStatement** + email delivery
- **VatReturn** model — per-jurisdiction return builder
- **EInvoice** model — ZATCA QR + XML, Peppol BIS, FatturaPA adapter pattern

## 5. Phase 3 — genuine differentiation (where we lap them)

- **AI agents wired to schema hooks**:
  - Anomaly detection → fills `JournalEntry.aiAnomalyScore`
  - Bank txn auto-categorisation → `BankStatementLine.aiSuggested*`
  - Auto-reconciliation suggestions → match groups in `Reconciliation`
  - Natural-language ledger query agent (already callable via MCP)
- **Statistical accounts** — KPIs in the GL (headcount, sqft, transactions). Useful for per-unit cost analytics and bank covenants. NetSuite-only feature; we can ship it as a flag on `Account`.
- **Live OLAP cube** auto-built from JournalLine — pre-aggregates account × period × {dim} so dashboards never aggregate at read time.
- **Realtime consolidation** across companies using the federation transport — one query rolls up subsidiaries in different databases.
- **Drag-drop report builder publishing back to GL** — users compose a report from JournalLine pivots, and any reusable aggregation becomes a saved "sub-account" anyone else can read.
- **Plugin marketplace for jurisdiction localizations** — chart templates, tax codes, e-invoicing adapters discoverable from the App Store.
- **AI co-pilot for month-end** — checks every reconciliation, flags stragglers, auto-creates accruals from PO/contracts where bills haven't landed.

---

## Implementation order (next turns)

| Turn | Scope |
|---|---|
| **NOW** | Invoice + Bill + Payment + PaymentTerm + FiscalPosition models + posting rules |
| Next | Asset + Depreciation + Budget |
| Next | FollowupAction + ReconciliationModel + CustomerStatement |
| Next | Period close workflow + Allocation schedules |
| Next | E-invoicing adapters (ZATCA first) |
| Next | AI agents (anomaly, bank rec, auto-categorise) |
| Next | OLAP cube + materialized views |
| Next | Multi-book accounting (parallel GLs) |
| Next | Consolidation engine |
