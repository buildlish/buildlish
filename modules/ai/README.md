# `@buildlish/module-ai`

The AI harness for Buildlish: pluggable LLM providers, agents, memory, autonomous policies, decision-trace learning loop, multi-agent orchestration, planner, suggestion review queue, and a Mosaic-protocol streaming surface for the AssistantPanel.

This document is the canonical map. Sub-surface docs live in:
- [components/AssistantPanel/README.md](components/AssistantPanel/README.md) — the UI surface details

---

## 1. Mental model — eight layers

```
┌───────────────────────────────────────────────────────────────────┐
│  Layer 8 — Surfaces                                                │
│  AssistantPanel (Mosaic UI) · Yahya (Slack/email) · MCP transport  │
│  Composer · Workflow nodes · Cron · REST /api/ai/*                 │
├───────────────────────────────────────────────────────────────────┤
│  Layer 7 — Orchestration                                           │
│  AgentOrchestrator (route / dispatch / fanOut) · PlannerService    │
├───────────────────────────────────────────────────────────────────┤
│  Layer 6 — AgentHarness                                            │
│  run() / stream() / suggest() — identity, audit, budget, memory,   │
│  tool gate, episode write                                          │
├───────────────────────────────────────────────────────────────────┤
│  Layer 5 — Security                                                │
│  SecurityGate (P1 identity, P2 tools, P3 approval, P4 budget,      │
│  P5 audit)                                                         │
├───────────────────────────────────────────────────────────────────┤
│  Layer 4 — Memory                                                  │
│  MemoryStore · MemoryRetriever · MemoryGraph · SuggestionService   │
│  InsightExtractor · Compaction                                     │
├───────────────────────────────────────────────────────────────────┤
│  Layer 3 — Autonomous triggers                                     │
│  PolicyRunner (event bus subscriber) · InsightExtractor            │
├───────────────────────────────────────────────────────────────────┤
│  Layer 2 — Skills + Tools                                          │
│  SkillRegistry (file-system discovery) · BaseSkill · MCPServer     │
│  catalog (auto-CRUD + module-authoring + ai-specific)              │
├───────────────────────────────────────────────────────────────────┤
│  Layer 1 — LLM providers                                           │
│  LLMProviderRegistry (Claude, OpenAI, Ollama, Custom, ...)         │
└───────────────────────────────────────────────────────────────────┘
```

Bottom-up rule: each layer composes the one below. Anything that runs an LLM goes through the harness. Anything destructive goes through the gate. Anything autonomous goes through the registry.

---

## 2. Data model — 13 tables

| Table | Purpose |
|---|---|
| `llm_providers` | Configured endpoints (kind: claude / openai / ollama / custom) |
| `llm_credentials` | Encrypted API keys (separate table — different read perm than provider rows) |
| `ai_skills` | Discovered from `modules/{any}/ai/skills/*.ts` + DB-authored |
| `ai_agents` | Code + persona + skills + scope + default budget |
| `ai_policies` | Reactive trigger: on `(targetModel, event)` run agent or workflow |
| `ai_runs` | Append-only audit log of every invocation (with `parent_run_id` for trees) |
| `ai_tool_grants` | Positive allow-list: `(tool, persona, surface)` triples |
| `ai_budgets` | Per-tenant per-period caps + counters |
| `ai_memories` | The knowledge tier — fact / preference / event / insight / document / episode / core |
| `ai_memory_links` | Directed edges between memories, records, tags, agents |
| `ai_insight_extractors` | Declarative rule: turn model events into memories |
| `ai_suggestions` | Subject-anchored proposals awaiting human verdict (the learning loop) |
| `ai_plans` | Explicit decomposition: ordered + dependency-graph steps |

All app fields use `lowercaseconcatenated` columns; audit fields (`created_at`, `updated_at`, `deleted_at`) keep snake_case.

---

## 3. The autonomous loop

A model lifecycle event → up to two parallel subscribers → memories + runs accumulate:

```
record created/updated/deleted
        │
        ├─→ PolicyRunner (services/PolicyRunner.ts)
        │     match active AiPolicy rows
        │     resolve runAs identity
        │     dispatch:
        │       agentCode    → AgentHarness.run()
        │       workflowCode → WorkflowExecutor.execute()
        │     rate limits: per-(policy,record) cooldown,
        │                  per-policy hourly cap,
        │                  global 100/min ceiling
        │
        └─→ InsightExtractor (services/InsightExtractor.ts)
              match active AiInsightExtractor rows
              run prompt → parse JSON → MemoryStore.writeMany
              same rate-limit triple as PolicyRunner
```

Both run through the same shared `eventBus` and tolerate failures per-policy / per-extractor.

---

## 4. The decision-trace loop (Rima-style, horizontal)

The piece that makes the system **get better over time**, across every model in the ERP.

```
agent / workflow / skill
        │
        ▼  proposes a change but doesn't apply it
   SuggestionService.suggest({ subjectModel, subjectId, kind, proposal })
        │
        ▼  creates an ai_suggestions row, status='pending'
   ┌────────────────────────────────────┐
   │     Review queue (any UI surface)   │
   └────────────────────────────────────┘
        │  human verdict: accepted / modified / rejected
        ▼
   SuggestionService.verdict(...)
        │
        ├─→ applies the proposal to the underlying record
        │   (for kind ∈ { set_fields, categorize, link })
        │
        ├─→ writes ai_memories(kind='preference', confidence={
        │     accepted: 0.95, modified: 0.9, rejected: 0.2,
        │     auto_applied: 0.85
        │   })
        │
        └─→ links suggestion.learned_memory_id → that memory
```

Every subsequent retrieval on the same `(subjectModel, subjectId)` now sees the preference. The agent's next suggestion is informed by the human's previous verdicts. **Works for any registered model** — `companies`, `invoices`, `leads`, `employees`, `your_custom_module` — because the loop keys off `(subjectModel, subjectId)`, nothing domain-specific.

Auto-apply: pass `autoApplyAbove: 0.9` when calling `suggest()` and high-confidence proposals skip the queue entirely while still writing the memory.

---

## 5. AgentHarness — the only place an agent runs

Three entry points, all enforce the same security + memory + audit invariants:

| Method | Use when | Returns |
|---|---|---|
| `AgentHarness.run(identity, opts)` | One-shot call, want the final answer | `{ runId, status, output, error }` |
| `AgentHarness.stream(identity, opts)` | Streaming UI (AssistantPanel) | `AsyncGenerator<StreamEvent>` of Mosaic blocks |
| `AgentHarness.suggest(identity, opts)` | Propose-but-don't-execute (verdict gate) | `{ suggestionId, status, runId }` |

What every call does, in order:
1. Resolve agent (when `agentCode` set) + identity override safety check
2. Open `AiRun` row up front so failures are audited
3. Budget pre-check
4. Pull tool catalog from MCPServer, filter via `SecurityGate.filterTools`
5. Compose system prompt: domain prompt (`modules/{x}/ai/AGENTS.md`) + agent persona + **core memory** (Letta-style) + **retrieved memories** (subject-anchored + topical + agent-scoped)
6. LLM loop with `requireApproval` gate per tool call + **auto-compaction** at ~80% context
7. Close run, increment budget, write **episode memory**

Identity threading: `runAs` is recorded explicitly on the run. The harness refuses elevation unless the original identity is system-trusted.

---

## 6. Multi-agent orchestration

[`AgentOrchestrator`](services/AgentOrchestrator.ts) on top of the harness:

| Verb | Use when |
|---|---|
| `route({ description, preferredAgentCode })` | Pick the best agent from the active catalog (LLM router on cheap rail) |
| `routeAndRun(identity, task)` | Routing + dispatch in one call |
| `dispatch(identity, opts)` | Run a specific agent as a child (depth-capped at 4) |
| `fanOut(identity, { children })` | Parallel children (capped at 20), all linked via `parent_run_id` |

The MCP tools `spawn_subagent` + `agent_route` expose these to running agents — Claude-Code-style fan-out from inside an LLM loop.

Tree reconstruction: every row in `ai_runs` has `parent_run_id` + `role` (planner / specialist / merger / subagent / plan_step). One SELECT gives the entire multi-agent flow.

---

## 7. Planner (plan-then-execute)

[`PlannerService`](services/PlannerService.ts) decomposes a goal into ordered steps:

```ts
const plan = await PlannerService.plan({
  goal: 'Reconcile last month's invoices and DM the team the summary',
  catalog: { agents: ['accounting'], tools: ['memory_save', 'yahya_send_message'] },
})
// → ai_plans row, status='draft', steps=[...]

await PlannerService.execute(plan.id, identity)
// → walks steps in dependsOn order, opens AiRun per step,
//   updates completedSteps, resumable if process restarts
```

Step shape: `{ id, label, kind: 'agent'|'tool', target, input, dependsOn[], status, runId? }`.

---

## 8. Memory graph (Obsidian-style)

Every memory write is parsed for wikilinks (`[[memory:UUID]]`, `[[record:table/id]]`, `[[tag:name]]`, `[[agent:code]]`) and `#hashtags`. Each becomes a row in `ai_memory_links`. The viewer ([components/pages/memory_graph.tsx](components/pages/memory_graph.tsx)) renders the local sub-graph around any focal node with force-directed SVG layout — node color by kind, edge thickness by weight, backlinks panel underneath.

Routes:
- `GET /api/ai/graph?focalKind=record&focalRef=companies/abc&hops=1` — sub-graph JSON
- MCP tool `memory_graph` — same payload through the LLM

---

## 9. Layered skill context — *what is this for?*

Three layers of "what does this mean" so an agent reading the registry
makes informed decisions instead of guessing from column names.

```text
field     →  @Model({ ai: { fields: { fieldName: AiFieldContext } } })
              description / examples / valueSemantics / ownerRole /
              triggers / danger / computed / hidden

model     →  @Model({ ai: { description, nameField, summaryFields,
              approvalRequired, module } })

service   →  modules/{code}/ai/services.ts → AiServiceContext[]
              workflow / integration / job / tool / view / report

module    →  modules/{code}/ai/AGENTS.md   (free-form domain prose)
```

All four are *optional*. The resolver gracefully degrades to whatever
exists — a model with only `description` still works; a fully-decorated
one carries through field semantics, triggers, danger levels, and
module-wide capabilities into every MCP tool description and prompt.

Three MCP tools let an agent introspect at runtime:

- `model_context({ model, format: 'json'|'markdown' })` — full envelope
- `field_context({ model, field })` — single field's semantics + safety signals
- `service_context({ module })` — non-CRUD capabilities a module exposes

The auto-generated CRUD tool descriptions ([packages/core/src/mcp/MCPServer.ts:buildFieldDescriptions](packages/core/src/mcp/MCPServer.ts)) already surface `danger`, `computed`, `triggers`, `ownerRole`, `examples`, and `valueSemantics` in every catalog row the LLM sees.

**Reference**: [modules/crm/models/CrmLead.model.ts:19-95](modules/crm/models/CrmLead.model.ts) carries the full pattern — copy that shape into other models to onboard them.

## 10. Skill discovery — the `ai/` subfolder convention

Any module can drop an `ai/` directory and its artifacts are auto-loaded:

```
modules/{your-module}/
  ai/
    AGENTS.md            ← domain prompt prepended for any agent on this module's data
    skills/
      *.ts               ← classes extending BaseSkill
    agents/
      *.ts               ← exported { code, name, persona, skills, scope, defaultBudget }
    policies/
      *.ts               ← exported { code, targetModel, event, agentCode|workflowCode, ... }
```

`SkillRegistry.discoverAll(modulesPath)` runs at boot. DB rows upsert so the UI sees what's available.

---

## 10. Security model — the five P-primitives

Enforced by [`SecurityGate`](services/SecurityGate.ts):

| | Primitive | Enforced where |
|---|---|---|
| **P1** | Identity — agent runs as a real user, no implicit elevation | `resolveIdentity()` at every surface entry |
| **P2** | Tool allow-list per (persona, surface), no wildcards | `filterTools()` before LLM sees catalog |
| **P3** | Approval gate for destructive tools | Per-tool-call check; emits `ApprovalBlock` |
| **P4** | Per-tenant budget caps | `checkBudget()` pre-flight + `incrementBudget()` post |
| **P5** | Append-only audit trail | `AiRun.steps[]` + parent/child linkage |

---

## 11. Observability

| Endpoint | Returns |
|---|---|
| `GET /api/ai/cost/summary?days=30` | Total runs / tokens / tool calls / cost |
| `GET /api/ai/cost/by-agent?days=30` | Same grouped by agent code |
| `GET /api/ai/cost/by-day?days=30` | Daily series for sparklines |
| `GET /api/ai/graph?focalKind=...&focalRef=...` | Memory sub-graph |
| `POST /api/ai/assistant` | SSE streaming agent (AssistantPanel) |

Read the audit trail via auto-API:
- `GET /api/v1/ai_runs?policyid=...` — every run a policy fired
- `GET /api/v1/ai_runs?parentrunid=...` — children of a multi-agent flow
- `GET /api/v1/ai_suggestions?status=pending` — the review queue

---

## 12. Setting up an autonomous agent — concrete steps

1. **Configure a provider**: insert one `llm_providers` + one `llm_credentials` row (UI: AI → Providers / Credentials).
2. **Define an agent**: drop a file at `modules/{x}/ai/agents/sales.ts` exporting `{ code: 'sales', name: 'Sales Agent', persona: '...', skills: ['lookup_lead', 'send_followup'] }`. Or insert an `ai_agents` row.
3. **Grant tools**: insert `ai_tool_grants` rows for `(persona='sales', surface='app', tool='leads_search')` etc.
4. **Set the budget**: insert an `ai_budgets` row for the current period with `maxTokens`, `maxToolCalls`, `maxCostUsd`.
5. **Author a policy**: drop `modules/{x}/ai/policies/onLeadCreated.ts` exporting `{ code, targetModel: 'leads', event: 'created', agentCode: 'sales', mode: 'review_below_confidence' }`. Or insert an `ai_policies` row.
6. **Create a lead** anywhere in the system — the policy fires the agent via `PolicyRunner`, the agent's suggestions land in the review queue (or auto-apply when high-confidence), every verdict feeds back as a preference memory, the next lead is handled better.

---

## 13. What's missing — roadmap

What's not in this module today, ranked by leverage:

1. **Live HTTP wiring for Composio + Browser** — the `modules/composio` and `modules/browser` scaffolds have working contracts but the actual API calls (Composio catalog sync / Stagehand instantiation) sit behind `TODO(live)` markers. Adds 1000+ SaaS tools + headless-browser automation when wired.
2. **Streaming SSE endpoint hooked to `AgentHarness.stream()`** — `routes/assistant.ts` exists but currently drives a flat LLM loop; swap its body to call `AgentHarness.stream()` so the AssistantPanel inherits all security/memory/audit.
3. **Review-queue UI** — `ai_suggestions` exists, MCP tools exist, but there's no first-class React surface yet. Auto-API + the AssistantPanel verdict tool work; a dedicated queue view would close the UX.
4. **Permission-aware ToolRegistry filtering** — `bridgeMcpTools()` exposes everything; the panel should consult `SecurityGate.filterTools()` per-user before rendering the catalog to the LLM.
5. **Vector backend swap** — `ai_memories.embedding` is jsonb; when pgvector is installed, flip the column type to `vector(N)` and point `MemoryStore.search()` at the `<=>` operator. Schema-only; no callers change.
6. **Cron-driven decay + expiry** — `MemoryRetriever.decay()` and `SuggestionService.expireStale()` exist but aren't scheduled. One `modules/cron` job per: daily memory decay + daily suggestion expiry.
7. **Per-user persona learning** — memories scope to user/team/tenant/agent; an opinionated default that auto-creates a per-user `scope='user'` core memory from accepted verdicts.
8. **Multi-modal** — providers return text only. Vision (image input) + audio (voice messages from Yahya) need provider-level support.
9. **Tracing export** — every `AiRun` could emit an OpenTelemetry trace span tree. Buildlish already has otel setup at the gateway; thread the span context through the harness.
10. **Public docs site** — this README is enough for developers; customers will need a hosted version with tutorials, recipes, and skill galleries.

---

## File map (orientation)

```
modules/ai/
├── manifest.json
├── package.json
├── tsconfig.json
├── index.ts                              ← AiModule.initialize + generateApis
├── models/                               ← 13 BaseModel definitions
├── services/                             ← the layered runtime
│   ├── LLMProviderRegistry.ts            ← pluggable providers
│   ├── providers/                        ← Claude / OpenAI / Ollama / Custom
│   ├── BaseSkill.ts
│   ├── SkillRegistry.ts                  ← discovers ai/ subfolders
│   ├── SecurityGate.ts                   ← P1-P5
│   ├── MemoryStore.ts                    ← write/search + embedder hook
│   ├── MemoryRetriever.ts                ← composes prompt section + LRU decay
│   ├── MemoryGraph.ts                    ← wikilinks + BFS sub-graph
│   ├── SuggestionService.ts              ← decision-trace loop
│   ├── InsightExtractor.ts               ← event → memory subscriber
│   ├── AgentHarness.ts                   ← run / stream / suggest
│   ├── AgentOrchestrator.ts              ← route / dispatch / fanOut
│   ├── PlannerService.ts                 ← plan + execute
│   ├── Compaction.ts                     ← auto-compact ~80% budget
│   ├── PolicyRunner.ts                   ← autonomous trigger subscriber
│   └── AiMcpTools.ts                     ← registers memory/suggestion/orchestration MCP tools
├── routes/
│   ├── assistant.ts                      ← SSE for AssistantPanel
│   ├── graph.ts                          ← memory graph endpoint
│   └── cost.ts                           ← cost dashboard endpoints
├── components/
│   ├── AssistantPanel/                   ← Mosaic-protocol streaming UI
│   └── pages/memory_graph.tsx            ← Obsidian-style graph viewer
├── ai/                                   ← this module's own agents/skills/policies
│   ├── AGENTS.md                         ← domain prompt for the ai module
│   └── skills/EchoSkill.ts               ← reference skill
└── scripts/
    ├── verify-harness.ts                 ← 46+ in-process checks
    └── integration-test.ts               ← 42 real-Postgres checks
```

---

## Verification

```bash
# In-process (no DB needed, ~2s)
npx tsx modules/ai/scripts/verify-harness.ts

# Real Postgres (creates + cleans up test data, ~10s)
npx tsx modules/ai/scripts/integration-test.ts
```

Last known good: **46/46** offline + **42/42** real-DB.
