/**
 * SkillContext types — the layered "what is this for" metadata an
 * agent reads when it touches a model, a field, or a module service.
 *
 * Three layers, each composable into the next:
 *
 *   field   → what THIS column means: semantics, examples, owner role,
 *             danger level, whether changing it triggers downstream
 *             effects an agent should think twice about.
 *
 *   model   → what THIS table represents in the business: who manages
 *             it, what lifecycle it has, what other models it relates
 *             to, what operations are common vs unusual.
 *
 *   service → what THIS module *does* that isn't a table: workflows,
 *             integrations, scheduled jobs, mail templates, scoring
 *             services, etc. An agent looking at the `crm` module
 *             should see "this module has a `lead_qualification`
 *             workflow you can fire" alongside the CRUD on crm_leads.
 *
 *   module  → the umbrella prose for a whole module — already covered
 *             by `ai/AGENTS.md`; we just normalise its shape here so
 *             the resolver returns a uniform envelope.
 *
 * Everything is optional. The resolver gracefully degrades to the
 * existing `description` / `help` fields when richer context isn't
 * provided. New context shows up automatically wherever the existing
 * MCP tool descriptions or skill prompts already consume model.ai.
 */

/**
 * Per-field context. Read at MCP tool registration time + on-demand
 * via the `field_context` tool. Attach by setting
 * `@Model({ ai: { fields: { fieldName: AiFieldContext } } })`.
 */
export interface AiFieldContext {
  /** Plain-language description. What does this field mean? */
  description?: string

  /** 1–3 short example values an agent can pattern-match against. */
  examples?: Array<string | number | boolean>

  /** Free-text semantics for fields whose meaning isn't obvious from
   *  the name — e.g. "stored in cents, not dollars" for `amount`. */
  valueSemantics?: string

  /** Who typically sets this field. Surfaces to the LLM as a hint about
   *  appropriate write authority. */
  ownerRole?: string

  /** When set, changes to this field have downstream effects an agent
   *  should consider — e.g. invoice.status='paid' triggers an email. */
  triggers?: string[]

  /** Heuristic safety signal. `none` = informational, `caution` = side
   *  effects, `danger` = irreversible or financially material. Agents
   *  should request approval (or refuse) on `danger` writes. */
  danger?: 'none' | 'caution' | 'danger'

  /** True for derived/computed fields. Tells the agent "don't write
   *  this directly, change the inputs instead". */
  computed?: boolean

  /** True when the field is intentionally hidden from AI altogether
   *  (PII, secrets, internal state). Resolver omits it from any
   *  context payload — same effect as not registering it. */
  hidden?: boolean
}

/**
 * Per-service context — describes a non-CRUD capability a module
 * exposes. The agent registry calls `SkillContextResolver.forModule()`
 * which folds these into prompts so an agent dispatched to "the CRM
 * domain" sees the same workflow / scoring / outreach services a
 * human dev would.
 *
 * Attach by exporting an array from `modules/{code}/ai/services.ts`.
 */
export interface AiServiceContext {
  /** Stable identifier — also the suggested MCP tool name when the
   *  service is callable. Use dotted form `{module}.{verb}`. */
  code: string

  /** What the service does, plain-language. */
  description: string

  /** kind: 'workflow' = a Workflow row by code, 'integration' = a
   *  third-party connector, 'job' = a cron/queue task, 'tool' = a
   *  custom MCP tool, 'view' = a UI surface worth opening on the
   *  user's behalf, 'report' = a report definition. */
  kind: 'workflow' | 'integration' | 'job' | 'tool' | 'view' | 'report' | 'other'

  /** When kind=workflow|tool|view, the concrete identifier to invoke. */
  ref?: string

  /** Subject models this service operates on. Used by the resolver to
   *  return the right services when an agent asks "what's available
   *  for crm_leads?". */
  models?: string[]

  /** When kind=tool/workflow, the MCP tools or workflow nodes used
   *  underneath. Lets the security gate intersect against grants. */
  requiredTools?: string[]

  /** Same safety signal as field context. Agents request approval on
   *  `danger`. */
  danger?: 'none' | 'caution' | 'danger'

  /** Example invocations rendered into the description. */
  examples?: Array<{ input: Record<string, any>; outcome: string }>
}

/**
 * The resolved package an agent or MCP caller gets back. Always
 * shaped the same regardless of which layers contributed.
 */
export interface ResolvedSkillContext {
  /** Which model the context is anchored to (if any). */
  model?: string

  /** Module that owns the model, when resolvable. */
  module?: string

  /** Plain prose — module AGENTS.md if present, falls back to the
   *  model's `description`. */
  domainPrompt?: string

  /** Model-level context lifted directly from `@Model({ ai: ... })`. */
  modelContext?: {
    description?: string
    nameField?: string
    summaryFields?: string[]
    approvalRequired?: string[]
  }

  /** Per-field map. Includes every writable field, with any matching
   *  `ai.fields[name]` merged in. Hidden fields are dropped. */
  fields?: Record<string, AiFieldContext & { type?: string; required?: boolean; reference?: string }>

  /** Services declared by the module — folded in only when at least
   *  one of `service.models` includes the requested model (or the
   *  caller asked for all services on the module). */
  services?: AiServiceContext[]
}
