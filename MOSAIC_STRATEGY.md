# Mosaic — Buildlish's answer to Prism / Claude Artifacts / GenUI

## TL;DR

The PRD you shared (Prism) is correct about the problem: **AI today emits
markdown when it should emit interfaces.** What it misses is that the
hard part isn't the *protocol* — it's the *components, the data layer,
the security model, and the distribution surface*. We already have
all of those.

Prism's strategy is "ship a JSON spec and 30 components and hope to
become a standard." That's an uphill 18-month battle against Anthropic,
OpenAI, and Vercel — all of whom can ship the same spec in a weekend
once they decide to.

**Our angle is different**: we don't need to be a standard. We need to
be the *best place to build interfaces for AI agents on top of real
business data*. Prism wins by being neutral. We win by being deep — every
view we ship knows how to query a real ERP/CRM, post entries, fire
workflows, and stream realtime updates back.

---

## The honest comparison

| Capability | Prism (proposed) | **Buildlish Mosaic** (what we'd ship) |
|---|---|---|
| Component protocol (JSON over wire) | their core thesis | ✅ trivial — JSON schema over our existing View definitions |
| Component count | 30 at launch | ✅ **32 view types already validated**, 14 already rendered |
| Sandboxing | iframe + CSP | ✅ same (already in place for embeds) |
| Data plane | none — they assume props come from the AI text | ⭐ **real data layer** — every view auto-connects to a model OR inline data; AI doesn't need to fetch + paste |
| Streaming | claim partial-JSON tolerance | ✅ already use Socket.IO for realtime view updates |
| Distribution | open-source, hope-to-become-standard | ⭐ **users ALREADY have the platform** — every view they build is reachable to every AI through MCP |
| Authentication / tenancy | not addressed | ✅ first-class (tenant context flows through every render) |
| Persistence | not addressed | ✅ AI can save a view, share via URL, schedule it as a report |
| Action / write-back | tool-call back to AI | ⭐ **direct write-back to our models** (post a journal, create a deal, send a message) without a round-trip to the LLM |
| Time-to-first-render | "<300ms p95" goal | ✅ already <300ms in dev |
| Component governance | TBD foundation | ✅ ComponentRegistry — anyone overrides any component for any model |
| Marketplace | promised year 2 | ✅ App store + module loader already exist |
| MCP integration | "MCP server reference impl" promised | ✅ **MCP server already shipping**, every model is a tool today |
| Real-world target user | "build AI apps" (abstract) | ⭐ "run a real business with AI as the UI" (concrete) |

**The difference**: Prism ships a spec without a substrate. We ship a
substrate that emits a spec.

---

## What "Mosaic" actually is

Three coordinated layers on top of what we already have:

### Layer 1: The Protocol (JSON envelope)
A canonical envelope an AI returns instead of raw text. Drops into any
chat surface (ours, Slack, Claude Desktop via MCP):

```jsonc
{
  "type": "mosaic.message",
  "version": "0.1",
  "stream_id": "msg_abc123",
  "blocks": [
    { "type": "text", "content": "Here are last month's overdue invoices:" },
    {
      "type": "view",
      "view": {
        "type": "list",
        "model": "acc_invoices",
        "filters": [["state","=","overdue"], ["dueDate","<","2026-04-01"]],
        "fields": { "name": {}, "partnerId": {}, "dueAmount": {} }
      }
    },
    {
      "type": "view",
      "view": {
        "type": "calendar",
        "data": [/* inline array — when AI has results from a non-Buildlish API */],
        "startField": "date",
        "titleField": "title"
      }
    },
    {
      "type": "form",
      "view": {
        "type": "form",
        "fields": { "amount": { "type": "money" }, "memo": { "type": "string" } },
        "submitAction": { "tool": "post_payment", "binds": { "amount": "$amount" } }
      }
    },
    { "type": "actions", "buttons": [
      { "label": "Send dunning email", "tool": "send_dunning" },
      { "label": "Schedule call", "tool": "open_calendar" }
    ]}
  ]
}
```

Anything an existing View can render, Mosaic can emit. **We invented zero
new component types** — the existing 32 already cover the Prism catalogue
and more.

### Layer 2: The Render Surface (chat + universal embed)
- `<ComposerChat />` — a React component that renders any Mosaic message inline as live, interactive views
- Embed: paste a Mosaic block in any HTML page (we already have OData / iframe / web component patterns)
- Slack / WhatsApp adapters — render via our existing `notify` / `webhook` modules
- Claude Desktop / Cursor / Open WebUI — MCP exposes our views as tools that return Mosaic blocks

### Layer 3: The Action Bridge (the hard part Prism handwaves)
When a user clicks a button / submits a form / changes a kanban card
in an AI-emitted view, the event:
1. Either fires a tool call back to the LLM (Prism's model — supported)
2. **OR** writes directly to our models via the existing API engine
   (typed, validated, audited, ACL-checked) — **without a roundtrip**

This is why we win: Prism has to ask the AI to ask the system to do
anything. We can let the AI delegate write authority to a component once,
and the user's interactions land directly in the database — auditable,
secure, observable, undoable.

---

## What we should build (and why this order)

### Sprint 1 — Foundations (this week)
1. **Mosaic protocol types** — TypeScript single source of truth
2. **`<ComposerChat />`** — renders text + views + forms + actions inline
3. **Inline-data view support** — views accept `data: []` instead of `model: '...'` (works with any API result, not just our DB)
4. **Table view renderer** — Excel-style editable grid (largest UX win still missing)
5. **AI-callable view emitter MCP tool** — `mosaic.compose(intent)` returns a Mosaic message

### Sprint 2 — The "wow" demo
6. **Drag-drop view composer in chat** — user can refine an AI-emitted view inline
7. **Streaming view updates** — partial-row streaming for lists/tables (just SSE)
8. **Action bridge** — direct DB writes from button/form/cell-edit events with optimistic UI

### Sprint 3 — Distribution
9. **Web Component build** — `<mosaic-view src="...">` embeddable in any HTML
10. **Slack / WhatsApp adapters** — Mosaic blocks → Block Kit / WhatsApp interactive messages
11. **Public renderer service** (`render.buildlish.dev`) — paste a Mosaic JSON → get a hosted live preview URL

### Sprint 4 — Marketplace
12. **Component overrides via ComponentRegistry** — third parties publish view component packs
13. **Mosaic packs for verticals** — Real Estate, Healthcare, Logistics, F&B (each is just a set of categories + views + chat tools)

---

## Why this beats Prism head-to-head

| Their advantage | How we neutralise it |
|---|---|
| First-mover on the protocol | We launch in 2 weeks, they're not shipped yet. Same window. |
| Open-source neutrality | We publish the Mosaic protocol *specification* as a free, openly-documented standard so any AI client can implement it — our implementation stays proprietary. |
| Cross-AI portability | Our protocol is just JSON over MCP, which every modern AI client speaks. **More portable than Prism's planned custom SDK.** |
| 30-component catalogue | We have 32 view types validated and 14 rendered. The other 18 are scheduled. |

| Our advantage | Why it's hard for them to copy |
|---|---|
| Real models + ACL + tenants under every view | They'd need to build an ERP. We did it first. |
| Direct write-back without LLM roundtrip | They have no database. |
| Realtime push out of the box | Their architecture assumes one-shot renders. |
| 10-protocol API surface (REST/GraphQL/SOAP/gRPC/JSON-RPC/OData/WS/WebRTC/MCP/Webhooks) | Their protocol is a 31st protocol layered on top. Ours subsumes them. |
| Hosted runtime ready (federation, queue, cache, ai/agent) | Months of engineering for them. |
| Multi-tenant, multi-locale, multi-currency | None of those for Prism. |

---

## Naming

I'd call it **Mosaic**:
- pieces (views) combine into a picture (interface)
- distinct from Prism (Vercel-adjacent), Loom (Atlassian), Cascade
- pairs well with our existing module names
- the brand "build a Mosaic in seconds" works

Alternative: **Compose** (verb-first), or stick with **Buildlish Live**.

---

## Recommendations summary

1. **Don't fork the Prism PRD.** Their protocol won't beat ours because they don't have our substrate.
2. **Ship the chat composer this week.** It's mostly wiring — every view type already renders.
3. **Open-source the Mosaic JSON spec.** Match Prism's openness, beat them on substrate.
4. **Position publicly as "the operating system for AI-native businesses"** — not "a UI library for AI apps." We're already further than that.
5. **Build vertical Mosaic packs.** A "Real Estate Mosaic" or "Clinic Mosaic" is a 1-day install that gives a customer a complete AI-driven workflow. Prism cannot ship that — they have no domain layer.
6. **Make every model AI-callable.** When a user asks the AI a question, the answer should be a view, not a sentence — by default, system-wide.
