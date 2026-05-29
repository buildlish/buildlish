# Workflow Builder — Product Requirements Document

**Module:** `modules/workflow`
**Editor route:** `#/base/workflow_editor`
**Owner:** Platform team
**Status:** Draft v1
**Date:** 2026-05-28

---

## 1. Executive Summary

Buildlish today ships a competent DAG executor (28 node types, MCP bridge, credential vault, scheduler, step-durable resumption) but the engine lives in a silo: it does not enforce model state machines, it has no human-in-the-loop approval primitive, it cannot evaluate dynamic conditions beyond simple field comparisons, and it does not unify the 25+ ad‑hoc `actionApprove` / `actionReject` patterns scattered across HRMS, Invoicing, Operations, Projects, and Accounting.

This PRD describes the work required to turn the existing engine into a **first-class Workflow Building System** that:

1. **Wires every model on the platform into the workflow runtime** — any model with a `static workflow` definition gets enforced transitions, guards, approvers, and audit logging for free.
2. **Adds dynamic, multi-level, expression-driven approvals** with delegation, escalation, role/manager/department resolution, and a unified `workflow_approvals` table.
3. **Introduces conditional logic everywhere** — field requirements, field visibility, transition guards, node execution, and approver resolution all evaluate a common expression language.
4. **Promotes AI to a first-class workflow primitive** — agents, skills, and policies execute as nodes under the same security gate, budget, and audit umbrella as any other step.
5. **Unifies the UX in `workflow_editor`** — one canvas builds: state machines, approval chains, automations, AI agent flows, and scheduled jobs.

We are *not* building a new engine. We are completing the one we have so it can replace every bespoke approval/state pattern in the monorepo.

---

## 2. Goals & Non-Goals

### Goals

* G1. Workflows can be authored, versioned, simulated, activated, and observed entirely from `workflow_editor`.
* G2. Any `BaseModel` subclass that declares `static workflow` is automatically governed by the runtime — no per-module code required for guards, approvals, audit, or notifications.
* G3. Approvals support: single approver, sequential chain, parallel quorum, dynamic resolution (role / manager / department / expression), delegation, escalation on timeout, override by superuser, and partial-line approval (e.g., per expense line).
* G4. A single expression language is used by: field `required`/`readonly`/`invisible`, transition guards, node `if` conditions, approver resolution, and AI policy conditions. Expressions are pure, sandboxed, and side-effect free.
* G5. AI agents (existing `ai` module) can be dropped onto the canvas as nodes; they obey the existing `SecurityGate` (identity, tool grants, budget, approval mode).
* G6. The system replaces — does not duplicate — the existing patterns in HRMS Leaves/Expenses, Invoicing Invoice/Payment, Accounting Expense Approvals, Projects, Operations Sales Orders.
* G7. End-to-end durability: a process kill mid-execution resumes within 60 seconds; no double-execution of an idempotent step.
* G8. P95 trigger-to-first-node latency under 250 ms for synchronous triggers (model event, manual, MCP).

### Non-Goals

* Replacing `modules/automations` (Activepieces). Activepieces stays the option for **external SaaS integrations** (Slack, Stripe, HubSpot, …). The Workflow Builder owns **in-platform** automation. The two interoperate via an `automations.runFlow` node.
* A new code-generation IDE. The Builder module remains the scaffolder; the Workflow editor consumes its output.
* Replacing `modules/cron`. CronJobs continue to schedule things; the workflow engine subscribes to them.
* A standalone rule engine for non-workflow use. The expression evaluator is internal to workflow + view layers.

---

## 3. Current State — What Exists Today

| Area | Status | Notes |
|---|---|---|
| DAG executor (`WorkflowExecutor`) | **Built** | Topological order, retries per node, continue-on-fail, step durability, crash-recovery via `resumeInterrupted`. |
| Node registry (28 types) | **Built** | 5 triggers, 6 logic, 10 actions, 4 transforms, 2 helpers. |
| Expression engine (templates only) | **Partial** | Resolves `{{trigger.x}}`, `{{nodes.X.output.y}}`, `$now`, etc. **No** boolean expressions, no operators, no functions. |
| Credential vault | **Built** | AES-256-GCM, 7 auth types. |
| Scheduler | **Built** | 30 s tick, resumes `waiting` executions. |
| MCP bridge | **Built** | Workflows ↔ LLM tools, bidirectional. |
| Webhook receiver | **Built** | Path-routed; **no HMAC verification yet**. |
| `BaseModel.workflow` (state machine) | **Partial** | `WorkflowEngine.validate()` and `executePostTransition()` exist in core, but only metadata-level today (transitions array unused by most models, no guard execution, no approver routing). |
| Approval primitive | **Missing** | Only `acc_expense_approvals` has a proper table; every other module hand-rolls `managerApprovedAt`, `hrApprovedAt`, etc. |
| Conditional `required` / `invisible` | **Missing** | `FieldDefinition.required` is a static boolean. `FormView` reads `readonly` / `invisible` as booleans, not expressions. |
| Approval node | **Missing** | No `Wait For Approval` node type. |
| AI agent node | **Built** | `AiAgent` runs via `AgentHarness` but not yet a workflow node type that respects gate/budget at workflow boundary. |
| Error handler workflows | **Stub** | `settings.errorWorkflowId` field exists, not wired. |
| Audit trail of transitions | **Missing** | Mail/Chatter exists but no automatic posting on state change. |
| Workflow editor UI | **Built** | `workflow_editor.tsx` page renders canvas; JSON-edit of nodes/edges. Needs upgrades, see §7. |

---

## 4. Personas & Top Use Cases

### Personas

* **P1 — Module engineer** (e.g., HRMS dev): declares `static workflow` on a model and expects the platform to do the rest.
* **P2 — Business admin** (ops / finance / HR manager): builds approval chains and conditional logic in the editor without writing code.
* **P3 — Power user** (analyst): wires AI agents, schedules, and external APIs into multi-step automations.
* **P4 — End user** (employee, sales rep): files leave requests, expense reports, sales orders; sees pending approvals, status, and history.
* **P5 — Auditor / Compliance**: needs immutable record of every transition, who approved, when, why.

### Top Use Cases

* **UC1.** Multi-level expense approval — line-item, with manager → finance → CFO chain, escalation if >24 h, delegation when approver on leave.
* **UC2.** Leave request — manager-approved then HR-approved; auto-approval for ≤1 day; quorum-of-2 for >5 days.
* **UC3.** Invoice posting — guarded by "all line items have analytic account" + "total > 0" + AI fraud-check agent + CFO approval if amount > 10 000.
* **UC4.** CRM lead nurturing — on stage change to "qualified", AI agent drafts proposal, sales manager approves, email send, schedule follow-up.
* **UC5.** Compliance check — on contract create, run AI legal-review skill; if confidence < 0.8 route to legal team; else auto-approve.
* **UC6.** Sales order → invoice → payment — chained state machine across Operations + Invoicing modules.
* **UC7.** New hire onboarding — on `hr_employee.afterCreate`, spawn parallel branches: provision accounts, send welcome email, schedule training, await IT confirmation.
* **UC8.** Inbound webhook → AI triage → ticket creation → assignment by skill — replaces a hand-rolled JS automation.

---

## 5. System Architecture

```
            ┌──────────────────────────────────────────────────────────┐
            │                     workflow_editor                      │
            │   (canvas, inspector, simulator, history, templates)     │
            └────────────┬─────────────────────────────────────────────┘
                         │ REST / WebSocket
┌────────────────────────▼──────────────────────────────────────────────┐
│                          Workflow Runtime                              │
│  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────────────┐   │
│  │ TriggerSources  │  │ WorkflowExecutor│  │  ExpressionEngine v2 │   │
│  │ model events    │──▶ DAG, retries,   │◀─│  (boolean + funcs)   │   │
│  │ cron, webhook,  │  │ step durability │  └──────────────────────┘   │
│  │ manual, mcp     │  └────────┬────────┘                              │
│  └─────────────────┘           │                                       │
│                                │                                       │
│  ┌────────────────────┐ ┌──────▼──────┐  ┌──────────────────────────┐ │
│  │  ApprovalEngine    │ │ NodeRegistry│  │  StateMachineEnforcer    │ │
│  │  resolve approvers │ │  (40+ types)│  │  beforeUpdate hook into  │ │
│  │  quorum, escalate, │ │             │  │  every BaseModel update  │ │
│  │  delegate          │ │             │  └──────────────────────────┘ │
│  └────────┬───────────┘ └──────┬──────┘                                │
│           │                    │                                       │
│  ┌────────▼────────────────────▼──────────────────────────────────┐    │
│  │            SecurityGate + AuditLogger + Mail/Chatter          │    │
│  │            (shared with AI agents — single set of rules)      │    │
│  └────────────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────┘
       │                       │                       │
   ┌───▼────┐             ┌────▼─────┐            ┌────▼────┐
   │ ai     │             │ cron     │            │automatio│
   │ Agents │             │ Jobs     │            │ns/Pieces│
   │ Skills │             │          │            │         │
   └────────┘             └──────────┘            └─────────┘
```

### Runtime principles

1. **One executor, many surfaces.** State-machine transitions, approval steps, scheduled jobs, AI policies, webhooks: all are produced as `WorkflowExecution` rows. There is no parallel approval runtime, no parallel policy runner — `PolicyRunner` becomes a *trigger source* that emits into the same executor.
2. **Pull, don't push.** Workflows subscribe to model lifecycle events via the `ModelEventBus` (new — see §8.4). Modules never call workflow code directly.
3. **Idempotent steps.** Every node carries an `idempotencyKey` derived from `(executionId, nodeId, attempt)`; the executor refuses to double-write a step that already has an output row.
4. **Side effects through reified nodes only.** A guard expression cannot mutate state. A condition cannot send email. All effects are explicit nodes — this is what makes the simulator (§7.4) and audit log (§6.9) tractable.

---

## 6. Functional Requirements

### 6.1 Workflow Definition

**Storage.** Continue to use `workflow_workflows`. Extend with:

| Column | Type | Purpose |
|---|---|---|
| `version` | int | bumped on publish; old versions retained for in-flight executions |
| `boundModel` | text | optional — if set, this workflow governs that model's state machine |
| `boundField` | text | the state field (default `state` or `status`) |
| `definitionJson` | jsonb | the canonical DAG + metadata (replaces ad-hoc nodes/edges columns at the API level; we keep columns for query convenience but treat definitionJson as source of truth) |
| `publishedAt`, `publishedBy` | ts, uuid | publish audit |
| `archivedAt` | ts | retired |

A workflow has three lifecycle states (independent of the engine's `status` column):
* **Draft** — editable, runnable in simulator only.
* **Published vN** — immutable; new triggers create executions against vN.
* **Archived** — no new executions; existing finish on their snapshot.

**`workflowSnapshot`** on `WorkflowExecution` (already exists) records the exact version the execution started against, so editing a published workflow never breaks in-flight runs.

### 6.2 Triggers

Extend the existing five triggers and add three:

| Trigger | Status | New requirements |
|---|---|---|
| Manual | Built | Add "ask for parameters" UI form (rendered from JSON schema). |
| Schedule (cron) | Built | Reuse `cron_jobs`; on workflow publish, upsert a CronJob row pointing at `/api/workflow/execute/:code`. |
| Webhook | Built | Add **HMAC signature verification** (header `X-Buildlish-Signature`, secret per workflow), optional **JSON schema validation** of payload, **replay attack window** (5 min). |
| Model event | Built | Currently only `afterCreate`/`afterUpdate`. Add: `afterDelete`, `beforeUpdate` (for veto), and **field-level** filters (`when status changes from draft to submitted`). |
| MCP tool | Built | No change. |
| **State transition** | **New** | Fires when a bound model attempts a transition; the workflow IS the transition (replaces ad-hoc `actionApprove`/`actionReject` methods). |
| **Approval decision** | **New** | Fires on approve/reject/delegate of a `workflow_approval` row; lets follow-up workflows react. |
| **Conversation message** (Yahya) | **New** | Fires when a record receives a chatter message matching a regex / mention. |

### 6.3 Node Catalog

Keep the 28 existing nodes. Add the following:

**Approval & Human-in-the-Loop**
* `RequestApproval` — creates `workflow_approval` rows, suspends execution until decision. Inputs: approver resolution rule, due date, escalation policy, message template, line-items (optional).
* `RequestSignature` — like approval but produces a signed PDF artifact.
* `AskUser` — interactive form prompt; pauses until user submits a typed form (different from approval — collects data, not yes/no).

**State Machine**
* `TransitionState` — moves the bound record to a target state, running guards. Emits before/after snapshots to audit.
* `AssertState` — fails the run if the record is not in expected state (used in long-running workflows that need to verify nothing else changed it).

**AI**
* `RunAgent` — invoke an `AiAgent` by code. Inherits the agent's `SecurityGate` (identity, tool grants, budget). Output: structured payload, conversation id, token cost.
* `RunSkill` — invoke a single `AiSkill` (cheaper, no agent loop). Use for classification, extraction, summarization.
* `AwaitAiSuggestion` — create an `AiSuggestion` row, suspend until human applies/rejects via the suggestion queue.

**Data / Records**
* `QueryRecords` (replaces ad-hoc HTTP-to-self) — runs a domain filter against any model and returns rows.
* `UpsertRecord` — create-or-update with conflict key.
* `AggregateRecords` — GROUP BY + SUM/COUNT/AVG.
* `WriteAudit` — explicit audit log entry (free-text, with structured tags).

**Flow Control**
* `Parallel` — fan-out to N branches, gather all (or first / quorum).
* `Loop` — for each item; bounded.
* `SubWorkflow` — call by code, with input mapping schema; supports timeout and error handler.
* `Throw` — abort the run with a typed error (caught by error handler workflow).

**Integration**
* `RunAutomation` — call `automations.runFlow(flowId, payload)` to bridge to Activepieces.
* `MoveToQueue` — enqueue a background job via `modules/queue`.

### 6.4 Conditional Logic — Expression Engine v2

The existing engine resolves `{{path}}` templates. Replace with a small, sandboxed expression language used by **every** layer that needs conditions.

**Surface.**
```
record.amount > 10000 && user.role == "manager"
items.filter(it => it.status == "pending").length > 0
contains(["draft","submitted"], record.state)
days_since(record.created_at) > 7
ai.classify(record.description, ["bug","feature","question"]) == "bug"
```

**Properties.**
* **Pure & sandboxed.** No `eval`, no `Function`, no I/O. Implemented as a hand-written Pratt parser + tree-walk interpreter (~600 LOC).
* **Bound contexts.** Variables: `record`, `old_record`, `user`, `tenant`, `now`, `nodes` (prior node outputs), `trigger`, `env` (allowlist).
* **Operators.** `+ - * / % == != < <= > >= && || !`, ternary `?:`, member access, array index, function call.
* **Stdlib functions.** ~40 deterministic helpers: `contains`, `len`, `lower`, `upper`, `match`, `days_since`, `hours_between`, `date`, `now`, `sum`, `avg`, `min`, `max`, `filter`, `map`, `coalesce`, `regex`, `json`, `format_currency`, `format_date`, `in_group`, `has_permission`.
* **AI calls** allowed inline but **must** declare cost — `ai.classify(text, labels)` and `ai.extract(text, schema)` go through the same `SecurityGate.checkBudget`.
* **Type-checked at publish time.** A workflow that references `record.foo` where `foo` doesn't exist on the bound model fails to publish.

**Where it is used.**
1. **Field `required`** — change `FieldDefinition.required` from `boolean` to `boolean | { expression: string }`.
2. **Field `readonly` / `invisible`** — same.
3. **Transition `guard`** — `WorkflowDefinition.transitions[i].guard: string` (expression).
4. **Approver resolution** — `approverExpression: "record.amount > 5000 ? 'cfo' : record.owner.manager_id"`.
5. **Node `if`** — every node carries optional `condition: string`; if false, node is skipped.
6. **AI policy `condition`** — replace current jsonb-tree with expressions.

### 6.5 Dynamic Approvals

New table: `workflow_approvals`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `executionId` | FK → workflow_executions | the run that asked for approval |
| `workflowNodeId` | text | which `RequestApproval` node |
| `subjectModel` | text | what record this is for |
| `subjectId` | uuid | |
| `level` | int | 1-based step in a sequential chain |
| `quorumRequired` | int | for parallel approvals; default 1 |
| `quorumReceived` | int | running total |
| `assigneeUserIds` | uuid[] | resolved assignees |
| `assigneeRoleCode` | text | nullable, role/group code if role-based |
| `delegatedFromUserId`, `delegatedToUserId` | uuid | |
| `dueAt`, `escalatedAt`, `escalatedToUserId` | ts, uuid | escalation track |
| `decision` | enum | `pending`, `approved`, `rejected`, `returned`, `delegated`, `auto_approved`, `expired`, `superseded` |
| `decidedAt`, `decidedByUserId`, `comment` | ts, uuid, text | |
| `lineDecisions` | jsonb | optional per-line approvals (e.g., expense lines) |
| `payloadSnapshot` | jsonb | record values at time of request — auditors care |
| `signature` | text | optional cryptographic signature when `RequestSignature` |

**Approver resolution.** `RequestApproval` node specifies one of:
* `static_users: ["uid-1", "uid-2"]`
* `role: "finance_approver"` — resolved against `User.roles`
* `manager_chain: { startFrom: "record.owner_id", maxLevels: 3 }` — walks `User.managerId`
* `department_role: { department: "record.cost_center", role: "controller" }`
* `expression: "record.amount > 10000 ? user_by_role('cfo') : record.owner.manager_id"`

Result is a list of user IDs. Quorum + mode decide outcome:
* `mode: "first_response"` — first decision wins.
* `mode: "all_must_approve"` — sequential; any reject fails fast.
* `mode: "quorum_of_N"` — parallel; N approvals needed.

**Delegation.** Each user has a `delegate_to_user_id` and `delegate_until` (new fields on `User`). When an approval is assigned to a delegating user, system creates a row pointing at the delegate, retaining original in `delegatedFromUserId`.

**Escalation.** If `dueAt` passes without decision, the engine:
1. Reassigns to the configured escalation target (next manager up the chain, or a fallback role).
2. Optionally re-notifies original assignee.
3. Logs escalation event to chatter.

**Approver UI.** A new `/inbox/approvals` view (under `web` module) shows every pending approval for the current user, grouped by source model. Bulk approve with reasons. Mobile-friendly.

**Replacement of existing ad-hoc patterns.** A migration (§13) generates `RequestApproval` nodes for the existing HRMS, Invoicing, Operations approval chains, retiring `actionManagerApprove`, `actionHrApprove`, `actionFinanceApprove`, etc. The legacy methods stay as **thin shims** that fire the corresponding approval decision for one release cycle, then are removed.

### 6.6 AI Agents as Workflow Nodes

* `RunAgent` node selects an `AiAgent` by code; inputs are mapped from prior node outputs.
* Identity: workflow execution carries `runAsUserId` (defaults to trigger initiator, overridable per node). `SecurityGate` resolves identity → permissions → tool grants → budget.
* `mode: "execute" | "suggest" | "review_below_confidence"` mirrors `AiPolicy.mode`. In `suggest`/`review` mode the node emits an `AiSuggestion` and waits for `AwaitAiSuggestion`.
* Budget: per-node `maxTokens`, `maxCostUsd`, with fallback to agent's `defaultBudget`. Exceeded budget → node fails with typed error (catchable by error handler).
* Tool grants: workflow author picks a subset of agent's allowed tools per node (defense in depth).
* Provider override per node (cheap-and-fast vs. reasoning).

**Replacement of `PolicyRunner`.** `AiPolicy` rows are migrated to **autonomous workflows** with model-event triggers + `RunAgent` nodes. The standalone `PolicyRunner` loop is retired.

### 6.7 State Machine Enforcement

Currently `BaseModel.beforeUpdate` calls `WorkflowEngine.validate()` if the model has `static workflow`. Today this is metadata-only on most models. Make it real:

1. **Publish-time:** when a workflow with `boundModel + boundField` is published, the runtime injects a hook into the model's lifecycle: any update that changes the bound field must match a defined transition.
2. **Guards:** `transition.guard` is now an expression evaluated against (`record`, `old_record`, `user`, …). Failing guard → 422 with reason.
3. **Routed via workflow:** instead of raw `UPDATE`, the API exposes `POST /api/v1/:model/:id/transition` with `{ to, comment, params }`. This dispatches the **State transition** trigger (§6.2) into the workflow engine. The engine runs the workflow — which performs the state change inside a `TransitionState` node — and returns the result.
4. **Backwards compatibility:** direct PUT/PATCH that changes the state field is rejected with 409 once a workflow is bound, except for **superuser bypass** (`X-Buildlish-Override: <reason>`), which is audited.
5. **Multi-state fields** (e.g., `SalesOrder.invoiceStatus`, `deliveryStatus`): a model can declare *multiple* `static workflows: WorkflowDefinition[]`. Each binds a different field independently.

### 6.8 Sub-workflows, Error Handlers, Retries

* `SubWorkflow` node already exists as `CallWorkflowNode`. Add: input mapping schema (typed against the callee's parameter definition), output mapping, **timeout** (kills callee if exceeded), and **bubble-up errors** (caller can `catch` callee errors).
* `Workflow.settings.errorWorkflowId` is wired: any uncaught error in a node triggers the configured workflow with `{ originalExecutionId, errorMessage, errorNodeId, snapshot }`.
* Per-node `retryOnFail`, `maxRetries`, `retryDelay`, `continueOnFail` already exist; add **exponential backoff** (`retryStrategy: "linear" | "exponential" | "fibonacci"`) and **dead-letter queue** — after max retries the run lands in `workflow_dead_letter` for inspection.

### 6.9 Audit Trail & Chatter Logging

Every transition, approval decision, AI suggestion, and node failure becomes a chatter post on the subject record via `MailService.postMessage`. Posts are structured:

```
[Workflow] Status changed: draft → submitted
By: Ahmed Alromaih
Reason: "Ready for review"
Workflow: leave_request_approval v3
Run: wfe_abc123
```

A separate `workflow_audit_events` table (immutable, append-only) records every state change with before/after snapshots, even for transitions that didn't post to chatter. Records are signed with a per-tenant key for tamper detection (FR-style requirement for finance/HR auditing).

### 6.10 Templates & Marketplace

* `BuilderTemplate` table already exists. Extend with: `category`, `industry`, `previewImage`, `parameters` (jsonb schema), `installedFromTenantId` (for sharing).
* Ship 20 first-party templates covering UC1–UC8 plus invoicing, contract approval, KYC, IT provisioning, complaint triage.
* Templates instantiate into Draft state — admin reviews, parameterizes, publishes.

---

## 7. Workflow Editor — UX Requirements

Current editor (`components/pages/workflow_editor.tsx`) renders a basic canvas. Upgrade to a production builder.

### 7.1 Canvas

* React Flow or equivalent; pan/zoom, mini-map, snap-to-grid, multi-select.
* Node palette grouped by category: Triggers, Logic, Actions, AI, Approvals, Data, Integration.
* Edges typed: `success`, `error`, `if-true`, `if-false`, `case-N`. Visually distinct, labelled.
* Inline validation: red border + tooltip on missing required configs; cannot publish if any error.

### 7.2 Inspector Panel

Right-side drawer. Per-node configuration with:
* Generic fields (name, condition expression, retry, timeout).
* Type-specific schema (rendered from each `NodeDefinition.inputSchema`).
* Variable picker — autocompletes `record.*`, `nodes.X.output.*`, `trigger.*`.
* Expression editor with syntax highlighting + live evaluation against the most recent test run.

### 7.3 Bind to Model

A workflow can declare `boundModel` from a model picker. Once bound:
* Trigger options expand (model lifecycle events become available).
* Expression autocomplete has full schema typing.
* `TransitionState` node shows a dropdown of declared states.
* "Replaces native methods" warning if the model has existing `actionApprove`-style methods that would be superseded.

### 7.4 Simulator

* "Test run" tab feeds a sample record through the workflow without side effects.
* Side effects (email, model writes, agent calls) are **stubbed** by default — the simulator returns canned responses; "dry-run mode" flag in execution.
* Step debugger: pause at each node, inspect inputs/outputs, modify, continue.

### 7.5 Run History & Observability

* Per-workflow runs list with status, duration, trigger source, cost (AI tokens), error preview.
* Click a run → execution timeline (Gantt-style), per-node inputs/outputs, logs, retries.
* Filter by failed / approved / pending / waiting.
* Re-run with edited input.

### 7.6 Versioning & Publishing

* Draft → Publish promotes to v(N+1). Diff view between versions (added/removed nodes, edge changes, config diffs).
* In-flight executions continue on their snapshot; new triggers use latest.
* Rollback = publish a prior version as v(N+1).

### 7.7 Approval Inbox (new page)

* Route: `#/base/approvals`.
* Tabs: My queue, Delegated to me, Awaiting others (read-only), History.
* Per-row: subject record summary, approval level, deadline, due-in countdown.
* Actions: Approve, Reject (with reason), Delegate (pick user + until), Request changes (returns).
* Bulk approve with shared comment.
* Email/notification deep-links land here.

---

## 8. Data Model Changes

### 8.1 New tables

* `workflow_approvals` — see §6.5
* `workflow_audit_events` — append-only, see §6.9
* `workflow_dead_letter` — see §6.8
* `workflow_versions` — per-publish snapshot (optional; can also use `workflowSnapshot` per execution)
* `workflow_inbox_subscriptions` — user → notification preferences per workflow

### 8.2 Extended tables

* `workflow_workflows` adds: `version`, `boundModel`, `boundField`, `publishedAt`, `publishedBy`, `archivedAt`, `parametersSchema` (jsonb).
* `workflow_executions` adds: `workflowVersion`, `parentApprovalId` (when execution is spawned by an approval reaction).
* `users` adds: `delegateToUserId`, `delegateUntil` for the delegation feature.

### 8.3 Field-definition extensions

`FieldDefinition.required | readonly | invisible | domain` accept `boolean | { expression: string }` going forward. View renderer + API validation parse and evaluate.

### 8.4 Event Bus

A new internal `ModelEventBus` (in core) emits typed events: `model.created`, `model.updated`, `model.deleted`, `model.field_changed`, `model.transition`. Subscribers are workflow triggers. This is the single point of integration between models and the workflow engine — eliminates direct references.

---

## 9. APIs

### REST

* `POST /api/workflow/execute/:code` — manual trigger (exists).
* `POST /api/workflow/webhook/:path` — webhook receive (exists). Add HMAC verification.
* `POST /api/workflow/:code/simulate` — dry-run.
* `POST /api/workflow/:code/publish` — publish current draft.
* `POST /api/workflow/:code/rollback` — publish a prior version.
* `GET  /api/workflow/executions/:id` — execution detail.
* `POST /api/workflow/executions/:id/cancel | retry | resume` — controls.
* `GET  /api/v1/workflow_approvals?assignee=me&status=pending` — inbox.
* `POST /api/v1/workflow_approvals/:id/decide` — `{ decision, comment, lineDecisions? }`.
* `POST /api/v1/workflow_approvals/:id/delegate` — `{ toUserId, comment }`.
* `POST /api/v1/:model/:id/transition` — bound-workflow transition entry.

### WebSocket

* `workflow:execution_update` — live progress in editor.
* `approval:new` — push to assignees' inbox badge.
* `approval:decided` — push to requester.

### MCP

* `workflow_execute`, `workflow_list`, `workflow_list_node_types` exist.
* Add `approval_list_pending`, `approval_decide` so AI agents can be approvers (with elevated audit).

---

## 10. Security & Permissions

* **Authoring** gated by `workflow:author` permission.
* **Publishing** gated by `workflow:publish` (separate from author so reviewers can gate).
* **Bound model workflows** also require write permission on the bound model.
* Each workflow has its own `runAsUserId` policy:
  * `trigger_user` (default) — runs as whoever triggered.
  * `service_account` — runs as a dedicated system identity.
  * `expression` — e.g., `record.owner_id`.
* All node-level effects go through `SecurityGate` — same code path as AI agents:
  * Identity resolution.
  * Tool/action allow-list.
  * Approval mode (auto vs. review).
  * Budget (tokens, cost, runs/hour).
* **Webhook HMAC** mandatory for any webhook trigger writing to a model.
* **Audit signing** — `workflow_audit_events` rows signed with HMAC of (prev_row_hash, payload) for tamper evidence.
* **Superuser override** of bound-model transitions requires explicit `X-Buildlish-Override` reason header, logged and shown in audit UI.

---

## 11. Performance, Scale, Reliability

* Trigger-to-first-node latency P95 < 250 ms for synchronous triggers; < 60 s for cron.
* Single-node execution overhead (engine + audit + logging) < 10 ms median.
* Step durability: every node output committed in a single transaction with the execution-state update. Crash mid-step → resumed by `resumeInterrupted` within the scheduler tick (60 s default; tunable down to 5 s).
* Idempotency: `(executionId, nodeId, attempt)` UNIQUE on `workflow_node_executions` prevents double-write.
* Approval scan: `workflow_approvals` indexed on `(status, dueAt)` for escalation sweep; on `(assigneeUserIds @>, status)` (GIN) for inbox.
* Long-running executions: workflows expected to live for weeks (e.g., contract approvals) supported via `waiting` state — no in-memory timers.
* Throughput target: 50 executions/sec/tenant for "small" workflows (≤5 nodes, no AI).

---

## 12. Telemetry & Observability

* Per-workflow metrics: executions/min, success rate, P50/P95 duration, AI token cost, error rate by node.
* OpenTelemetry traces — one span per node, attributes: nodeType, executionId, workflowCode, runAsUserId, tokensUsed.
* Structured log per node: `level, executionId, nodeId, status, durationMs, errorMessage`.
* Dashboards in `modules/monitor` (existing module) — Grafana-style panels for workflow throughput, slowest nodes, AI budget burn-down, pending approvals SLA breach count.

---

## 13. Migration & Rollout Plan

Sequenced rollout. Each phase ships independently with a feature flag (`workflow_v2.{phase}`).

### Phase 0 — Foundations (2 weeks)

* Expression engine v2 (parser + interpreter + stdlib).
* `ModelEventBus` in core.
* `workflow_audit_events` table + signer.
* Extend `FieldDefinition` typing for conditional required/readonly/invisible.

### Phase 1 — Approvals & State Machine (3 weeks)

* `workflow_approvals` table + ApprovalEngine (resolve, quorum, delegate, escalate).
* `RequestApproval`, `RequestSignature`, `AskUser`, `TransitionState`, `AssertState` nodes.
* `User.delegateToUserId` + delegation UI.
* `/inbox/approvals` page + WebSocket push.
* `POST /api/v1/:model/:id/transition`.
* Bind to first three models end-to-end: `LeaveRequest`, `ExpenseReport`, `Invoice`. Legacy `actionApprove` etc. become shims.

### Phase 2 — Editor v2 (3 weeks)

* New canvas (React Flow), inspector, variable picker, expression editor.
* Simulator (dry-run mode + stubbed effects).
* Version diff + publish/rollback flow.
* Templates gallery seeded with 8 first-party templates.

### Phase 3 — AI Promotion (2 weeks)

* `RunAgent`, `RunSkill`, `AwaitAiSuggestion` nodes.
* Retire `PolicyRunner`; migrate `AiPolicy` rows to autonomous workflows.
* AI cost dashboards.

### Phase 4 — Resilience & Integrations (2 weeks)

* Error handler workflow wiring (`errorWorkflowId`).
* Dead-letter queue + UI.
* Webhook HMAC + schema validation.
* `RunAutomation` (Activepieces bridge) node.

### Phase 5 — Migration Sweep (4 weeks, can parallelise)

* Generate workflows for remaining ad-hoc state machines: Operations Sales Order, Projects, HRMS Loans/Bonuses/Promotions, Accounting Expense (already partly modelled via `acc_expense_approvals` — port natively).
* Retire shims after a one-release deprecation window.

### Phase 6 — Polish (ongoing)

* Templates marketplace UI.
* Inbox mobile view.
* Per-tenant analytics.

**Risk register.**
* *Performance regression* on hot models when transitions are routed through workflow engine. Mitigation: short-circuit if no workflow is bound; benchmark before each migration.
* *Backwards compatibility* with legacy `action*` methods. Mitigation: shims for one release; documented deprecation.
* *Expression engine surface area* — keep stdlib minimal, no extension points until v2.1.
* *AI cost runaway* — `SecurityGate.checkBudget` is mandatory; nodes that omit budget config inherit workflow-level cap.

---

## 14. Acceptance Criteria

A reviewer accepts the system if all of the following hold on a freshly seeded tenant:

1. From `workflow_editor`, an admin can build, simulate, publish, and observe a workflow that triggers on `crm_lead.afterCreate`, runs an AI agent to qualify the lead, requests approval from the lead owner's manager if `lead.amount > 5000`, transitions the lead to `qualified` on approval, and posts a chatter message — without writing any code.
2. The same admin can bind a workflow to `Invoice` with states `draft → submitted → approved → posted → paid`, define guards (`record.total > 0`, `len(record.lines) > 0`), and have `POST /api/v1/Invoice/:id/transition` reject illegal transitions with 422 and a typed error.
3. A user delegates to a colleague for 7 days; approvals routed to the user land in the colleague's inbox; chatter shows "delegated from".
4. Killing the runtime mid-execution and restarting it: the in-flight execution resumes from the last completed node within 60 seconds, no step double-executes.
5. An expense report with 5 lines is partially approved (3 lines approved, 2 returned); the workflow records lineDecisions correctly and re-routes only the returned lines.
6. An AI agent node consumes 12k tokens; budget cap is 10k; the run fails with `BUDGET_EXCEEDED`; the error handler workflow fires and notifies the workflow owner.
7. The simulator runs the same workflow with a sample lead and shows every node's input/output without side effects.
8. Version 2 of a workflow is published while v1 has 30 in-flight executions; v1 executions complete on their snapshot; new triggers use v2.
9. A `superuser` flips an invoice from `posted` back to `draft` with override header; `workflow_audit_events` records the override with reason, and the next audit signature verifies the chain.
10. Tenant admin views a dashboard showing the top 5 slowest nodes, AI token burn-down, and SLA-breached approvals.

---

## 15. Open Questions

* **Q1.** Should expression engine v2 support user-defined functions stored as records? Not in v1 — keep deterministic. Revisit if real demand.
* **Q2.** Do we support cross-tenant workflow templates published to a marketplace? Out of scope for initial rollout; templates ship as first-party only.
* **Q3.** For very high-throughput tenants, do we need a partitioned executor (one worker pool per tenant)? Phase-7 work if metrics show contention.
* **Q4.** Approval signatures — do we need eIDAS-grade signing or is HMAC sufficient? Depends on regulated-industry customers. Start with HMAC, add PKI signing as opt-in.
* **Q5.** Workflow exports — YAML/JSON download for git versioning of workflow definitions? Strongly desired by ops teams; add to Phase 2.

---

## 16. Appendix — Replacing Legacy Patterns

Mapping from existing ad-hoc surfaces to the new system. Each row gets a migration workflow shipped as a template.

| Module | Legacy surface | Replacement |
|---|---|---|
| HRMS Leaves | `LeaveRequest.actionManagerApprove`, `actionHrApprove`, `state` enum | Bound workflow with `RequestApproval` × 2 levels, escalation 24h |
| HRMS Expenses | `ExpenseReport.actionManagerApprove`, `actionFinanceApprove`, `actionMarkPaid` | Bound workflow + per-line approvals |
| HRMS Loans | `LoanApplication.actionApprove` | Bound workflow with role-based approver |
| Invoicing | `Invoice.actionPost`, status enum, `Payment.actionComplete` | Bound workflows; guard expressions for line validation |
| Operations Sales | `SalesOrder.actionConfirm`, multi-state (state/invoiceStatus/deliveryStatus) | Three bound workflows, one per state field |
| Projects | `Project.actionStart`, `ProjectExpense.actionApprove` | Bound workflows |
| CRM | `CrmLead.stageId` pipeline, `CrmActivity.status` | Optional bound workflow for stage progression; activity remains free |
| Accounting Expense | `ExpenseApproval` table + multi-level decisions | First-class — port to `workflow_approvals` with `level` field |
| AI Policy | `AiPolicy` autonomous loop | Autonomous workflow with model-event trigger + `RunAgent` node |
| Cron Job | `CronJob.targetAction` → server method | Cron-triggered workflow |

End of document.
