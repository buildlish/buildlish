# Buildlish vs. GoHighLevel / HubSpot / Zoho / Monday / Salesforce

How to beat all-in-one SMB/agency platforms — without becoming one.

---

## 1. Honest market scan

| Player | What they do well | What they fail at |
|---|---|---|
| **GoHighLevel** | All-in-one for marketing agencies: CRM + funnels + booking + SMS + reviews + courses. White-label SaaS mode. | Apps are bolted on, not integrated. CRM doesn't share data with funnels. Hits a ceiling at ~100 users. No real ERP. Closed source. |
| **HubSpot** | Polished CRM, marketing automation, customer service hubs. Best-in-class UX. | Per-contact pricing punishes growth. Customisation requires apps. No ERP. Expensive. |
| **Salesforce** | Enterprise CRM with the largest ecosystem (AppExchange). | Implementation costs > license. Slow. Apex programming. No native ERP (NetSuite, Mulesoft acquired separately). |
| **Zoho One** | 40+ apps under one license, very cheap. Self-hostable variant exists (Zoho Catalyst). | Apps have different UIs, different data models. Integrations are fragile. Looks dated. |
| **Monday.com** | Beautiful work-OS UI with kanban / timeline / gantt. Widely loved. | Not a real CRM, not a real ERP, not a real accounting system. Data isolated per board. |
| **Pipedrive** | Visual sales pipeline. Easy. | Just CRM — leaves you to glue 12 SaaS tools around it. |
| **ClickFunnels** | Funnel + landing page builder. | Locked-in design. Not a CRM. Not an ERP. |
| **Kajabi** | Courses + memberships + email. | One-trick pony. |
| **Calendly** | Booking. | One-trick pony. |
| **NetSuite** | Real ERP + CRM. | $100k+ to deploy. Enterprise-only. |

**Pattern:** SMB owners are paying for 8-12 SaaS tools that don't share data — GoHighLevel exists because of that pain. But GHL itself isn't a real OS: its CRM doesn't speak to its calendar in any meaningful way, and there's no accounting/inventory/HR underneath.

---

## 2. What we already have they don't

| Capability | Buildlish | GHL | HubSpot | Zoho | Monday | Salesforce |
|---|---|---|---|---|---|---|
| **Truly unified data model** (Contact = Lead = Customer = Patient) | ✅ | ❌ | partial | partial | ❌ | partial |
| **Real ERP** (accounting + inventory + purchase + assets) | ✅ | ❌ | ❌ | ✅ (Zoho Books separate) | ❌ | only via NetSuite |
| **Multi-dim accounting GL** | ✅ | ❌ | ❌ | ❌ | ❌ | partial |
| **Asset / lease accounting (IFRS 16)** | ✅ | ❌ | ❌ | ❌ | ❌ | partial |
| **Multi-protocol API** (REST/GraphQL/SOAP/gRPC/JSON-RPC/OData) | ✅ | partial | partial | partial | partial | partial |
| **Federation across services** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Visual workflow + MCP** | ✅ | partial | ❌ | partial | partial | partial |
| **No-code studio + module builder** | ✅ | ❌ | ❌ | partial (Creator) | partial | partial |
| **AI-first hooks throughout schema** | ✅ | partial | partial | partial | partial | partial |
| **Self-hostable (enterprise)** | ✅ | ❌ | ❌ | partial | ❌ | ❌ |
| **Realtime everything via WebSocket** | ✅ | partial | partial | partial | partial | partial |
| **autoView (zero-config UIs)** | ✅ | ❌ | ❌ | ❌ | ❌ | partial |

---

## 3. What we're missing to compete head-on with GHL

These are the gaps that stop a marketing agency / SMB from picking us today:

| Gap | Why it matters | Build effort |
|---|---|---|
| **Deal Pipeline / Opportunity** | Sales reps live in pipelines. We have Contacts but no Deals model. Without this, "we have CRM" is a lie. | **S** (1 model + kanban view + stage transitions) |
| **Calendar / Booking** | Calendly + meeting scheduling + resource booking. Agencies live in calendars. | **M** (Event + Calendar + Availability + BookingPage) |
| **Forms / Surveys builder** | Lead capture, NPS, intake forms, signup. Should generate models + push to CRM. | **M** (FormDefinition + FormField + Submission + drag-drop UI) |
| **Funnel / Landing page builder** | Most agencies pay for ClickFunnels. We have a Website module — extend with funnel-specific patterns (one-page → upsell → thank-you). | **M** (Funnel + Step + variant + A/B test) |
| **Two-way SMS / WhatsApp / Email inbox** | Unified conversation thread per contact (omni-channel inbox). | **L** (Conversation + Message + Channel adapters for Twilio/Meta/SES) |
| **Reviews & Reputation** | Google / Facebook / Yelp review monitoring + auto-request after sale. | **M** (ReviewSource + Review + ReviewRequest + cron sync) |
| **Memberships / Courses** | Sell digital products with drip content + progress tracking. | **L** (Course + Lesson + Enrollment + Progress + Cohort) |
| **Subscription / recurring billing** | Monthly SaaS billing with dunning, upgrades, downgrades, proration. | **M** (Plan + Subscription + UsageRecord + DunningRule — extends Invoicing) |
| **AI Chatbot / Conversational AI** | Embed chat on customer's website + voice receptionist (Twilio + LLM). | **L** (Bot + BotConversation + Channel adapters + LLM router) |
| **Customer Portal** | Where customers see invoices/orders/tickets, pay, message us. | **M** (Portal already partial — add per-tenant theming + module surfacing) |
| **Affiliate / Referral program** | Track referrals, calculate commissions, payout. | **M** (Affiliate + ReferralLink + Conversion + Commission) |
| **Reputation-grade reporting** | Weekly client report PDF auto-emailed (agency selling-point). | **S** (extends Reporting module) |
| **White-label SaaS mode** | Agency resells the platform to its clients with own branding. | **L** (per-tenant domain + theme + billing + sub-tenant model) |
| **Pipeline automations** (Zapier-killer) | Trigger → condition → action across modules. We have Workflow — needs sales-specific cards. | **S** (extends Workflow with pipeline triggers) |

Effort: **S** = days, **M** = 1-2 weeks, **L** = 2-4 weeks.

---

## 4. Where we win against ALL of them (10 unique angles)

These are positioning angles. Use them in marketing copy and product decisions.

### 1. "The ERP that thinks like a CRM"
Most CRMs (GHL/HubSpot/Pipedrive) bolt accounting on as an integration to QuickBooks. Most ERPs (NetSuite/Odoo) bolt CRM on as a sales module. We're the only one where **a Contact IS a Customer IS a Vendor IS an Employee IS a Patient** — one row, multiple roles. A deal won automatically creates an SO, an invoice, a stock reservation, a delivery, journal entries. Zero glue code.

### 2. "AI-first, not AI-bolted-on"
Every model has `ai*` fields baked in. The MCP server exposes the entire system to LLMs natively. The Posting Engine has anomaly hooks. Bank rec has auto-categorisation hooks. Sales has lead-scoring hooks. Asks like *"show me last quarter's unpaid invoices grouped by sales rep, sorted by ageing"* work with no plugin.

### 3. "Compose, don't customize"
GHL forces their layout. Salesforce makes you build Apex apps. We have:
- `autoView` — UIs generate from schema
- ComponentRegistry — every screen replaceable
- ModuleLoader — nested submodules, marketplace-ready
- Maker module — dynamic models without code
- Workflow editor — visual DAG

A customer can fork a screen, change a field, add a workflow — never write code.

### 4. "Real-time by default"
Every confirmed event emits on the event bus → Socket.IO → tiles refresh. NetSuite caches and runs nightly batches. GHL polls. We push.

### 5. "Multi-protocol native"
REST, GraphQL, SOAP, gRPC, JSON-RPC, OData, Webhooks, WebSocket, WebRTC, Power BI push, MCP — all in core, zero plugins. Big enterprise integrations are friction-free; SMB integrations work via Zapier; AI integrations work via MCP.

### 6. "Federation that actually works"
A holding company runs each subsidiary as its own service. A consolidated balance sheet rolls up across services in real time. Salesforce's "Multi-Org" is paid; ours is core.

### 7. "Multi-book accounting" (better than NetSuite's paid feature)
Parallel GLs for tax vs GAAP vs IFRS via `JournalLine.bookKind` — one source data, multiple statements. Coming in next phase.

### 8. "Open source + self-hostable"
Concerns about SaaS vendor lock-in vanish. Customers can audit every line of code. Agencies can white-label without per-seat licence fees.

### 9. "One CoA, infinite jurisdictions"
The `AccountPurpose` indirection means switching CoA between US GAAP, IFRS, KSA SOCPA, UAE — zero rule rewrites. Competitors require re-engineering the integration layer.

### 10. "An ERP for the AI era"
LLMs operate the system through MCP. The dev panel runs the system. The Error Debugger watches the system. Every error is one click to "fix this for me" with full context. None of the incumbents are designed for this.

---

## 5. Recommended 90-day roadmap to compete with GHL

Order by what unlocks the most customer use-cases per turn:

### Sprint 1 — "Make CRM real"  *(highest leverage)*
1. **Deal Pipeline** module (Deal, Stage, Pipeline, Touchpoint→Deal linkage)
2. **Calendar + Booking** module (CalendarEvent, BookingPage, Availability, Resource)
3. **Forms / Surveys** module (FormDefinition, FormField, FormSubmission → auto-create Contact / Deal)
4. **Pipeline automations** in the existing Workflow module (Deal-stage triggers, lead-score actions)

### Sprint 2 — "Make Funnel real"
5. **Funnel** extension of the Website module (Funnel, Step, Variant, A/B)
6. **Customer Portal** revamp (per-tenant theme, module-driven menu)
7. **Email Sequence + Drip Campaign** extension of Marketing module
8. **Reviews** module (ReviewSource + sync + auto-request after sale event)

### Sprint 3 — "Make Conversations real"
9. **Conversations** module (omni-channel inbox: SMS/WA/email/web chat → single Conversation thread per Contact)
10. **AI Chatbot** module (Bot + KnowledgeBase + LiveHandoff)
11. **Subscription Billing** extension of Accounting (Plan, Subscription, UsageRecord, dunning)
12. **Affiliate** module (Affiliate, ReferralLink, Conversion, Commission)

### Sprint 4 — "Make White-label real"
13. **White-label / SaaS Mode** (per-tenant domain + theme + billing plan + sub-tenant model)
14. **Agency Dashboard** (manage client tenants from one screen)
15. **Memberships / Courses** module (Course, Lesson, Enrollment, Progress, Cohort, Certificate)
16. **AI Co-pilot per screen** (page-aware LLM helper using MCP)

After 90 days: **everything GoHighLevel does, plus real ERP, plus federation, plus enterprise-grade self-hosting.**

---

## 6. Three things to do RIGHT NOW

If we can only ship three things this week to start the gap-close:

1. **Deal Pipeline module** — without it, calling ourselves a CRM is a stretch. Smallest amount of code, biggest customer perception jump.
2. **Calendar + Booking module** — every SMB on earth uses Calendly. Replace it.
3. **Forms / Surveys module** — lead capture without forms is impossible. Auto-creates Contacts. Feeds the pipeline.

Together these three unlock the "marketing agency" persona that GHL owns today.

Want me to build any of these now? I'd recommend starting with **Deal Pipeline** since it slots directly into the existing Contacts + Operations.Sales models.
