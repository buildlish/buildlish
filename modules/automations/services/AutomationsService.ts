import { logger } from '@buildlish/core'
import { createHmac } from 'node:crypto'
import { Workflow, WorkflowExecution } from '@buildlish/module-workflow'

/**
 * AutomationsService — the façade Buildlish modules import to plug the
 * embedded Activepieces (CE) builder into their UI and to fire flows
 * from server-side events.
 *
 *   import { AutomationsService } from '@buildlish/module-automations'
 *
 *   // 1. Issue an embed token for a workspace user — the UI passes
 *   //    this to the Activepieces builder iframe.
 *   const token = await AutomationsService.issueEmbedToken({
 *     tenantId, userId, projectExternalId: tenantId,
 *   })
 *
 *   // 2. Fire a flow from a Buildlish event.
 *   await AutomationsService.runFlow({
 *     flowId: 'fl_abc',
 *     payload: { event: 'invoice.paid', invoice: { ... } },
 *   })
 *
 *   // 3. Trigger a tenant-defined flow by webhook key (the recommended
 *   //    pattern — Buildlish events fan out to a single "Buildlish
 *   //    event" webhook per tenant, and the customer's flow filters).
 *   await AutomationsService.dispatchEvent(tenantId, 'invoice.paid', payload)
 *
 * Env:
 *   ACTIVEPIECES_URL              default `http://activepieces`
 *   ACTIVEPIECES_API_KEY          admin API key (issues tokens, manages projects)
 *   ACTIVEPIECES_JWT_SECRET       used to sign embed JWTs (must match AP_JWT_SECRET in the AP container)
 *   ACTIVEPIECES_EVENT_BUS_PATH   webhook prefix, default `/api/v1/webhooks`
 *
 * When `ACTIVEPIECES_URL` is unset (dev/test), the service runs in
 * `inline` mode — token/runFlow calls return deterministic stubs and
 * dispatchEvent logs the payload. Module code paths still work and
 * the tests don't need an AP container.
 */

export interface EmbedTokenInit {
  tenantId: string
  userId: string
  /** External project id — typically the tenantId so each workspace
   *  gets its own Activepieces project. */
  projectExternalId: string
  /** Optional first/last name surfaced in the embedded UI. */
  firstName?: string
  lastName?: string
  /** TTL in seconds for the JWT. Default 1 hour. */
  ttlSeconds?: number
}

export interface RunFlowInit {
  flowId: string
  payload: unknown
  /** Optional idempotency key for at-most-once delivery. */
  idempotencyKey?: string
}

/** Workflow trigger source — mirrors the WorkflowExecution.triggeredBy enum. */
export type WorkflowExecTrigger =
  | 'manual'
  | 'schedule'
  | 'webhook'
  | 'model_event'
  | 'mcp_tool'
  | 'sub_workflow'
  | 'retry'

export interface CreateWorkflowInit {
  /** Stable code (unique). */
  code: string
  /** Human-readable name. */
  name: string
  description?: string
  tags?: string[]
  /** Tenant ownership — stamped into Workflow.settings.tenantId. */
  tenantId: string
  /** Activepieces project id — defaults to tenantId so each workspace
   *  has its own AP project. */
  projectExternalId?: string
  triggerType?: 'manual' | 'schedule' | 'webhook' | 'model_event' | 'mcp_tool'
  triggerConfig?: Record<string, unknown>
  settings?: Record<string, unknown>
}

export interface PieceManifest {
  /** Unique slug, e.g. "buildlish-crm" */
  name: string
  displayName: string
  description: string
  /** Lucide / static icon URL */
  iconUrl?: string
  /** Triggers (events) and actions this piece exposes. */
  triggers: PieceTriggerSpec[]
  actions: PieceActionSpec[]
}

export interface PieceTriggerSpec {
  name: string
  displayName: string
  description: string
  /** Buildlish event name that fires it, e.g. `invoice.paid` */
  event: string
  sampleData?: unknown
}

export interface PieceActionSpec {
  name: string
  displayName: string
  description: string
  /** Free-form spec describing inputs. Activepieces will render fields
   *  for each; we keep the schema permissive so module authors can
   *  iterate without a generator step. */
  inputs?: Record<string, { type: 'string' | 'number' | 'boolean' | 'json'; required?: boolean; description?: string }>
  /** Server-side handler invoked when the action runs. Receives the
   *  resolved inputs; returns the action result that feeds the next step. */
  handler: (inputs: Record<string, unknown>, ctx: { tenantId: string; userId?: string }) => Promise<unknown>
}

type Mode = 'remote' | 'inline'

export class AutomationsService {
  private static mode: Mode = process.env.ACTIVEPIECES_URL ? 'remote' : 'inline'
  private static config = {
    url: (process.env.ACTIVEPIECES_URL || '').replace(/\/$/, ''),
    apiKey: process.env.ACTIVEPIECES_API_KEY || '',
    jwtSecret: process.env.ACTIVEPIECES_JWT_SECRET || '',
    webhookPath: process.env.ACTIVEPIECES_EVENT_BUS_PATH || '/api/v1/webhooks',
  }
  private static pieces = new Map<string, PieceManifest>()
  /** tenantId → tenant event webhook url (set per tenant during onboarding). */
  private static eventWebhooks = new Map<string, string>()
  private static modeLogged = false

  /**
   * Issue a short-lived JWT the front-end passes to the embedded
   * Activepieces builder. Activepieces auto-creates the project + user
   * on first use (matching by externalId) so onboarding is one call.
   */
  static async issueEmbedToken(init: EmbedTokenInit): Promise<string> {
    this.logModeOnce()
    if (this.mode === 'inline') return `inline.${init.tenantId}.${init.userId}.${Date.now()}`
    if (!this.config.jwtSecret) {
      throw new Error('[automations] ACTIVEPIECES_JWT_SECRET not set — cannot issue embed token')
    }
    const ttl = init.ttlSeconds ?? 3600
    const now = Math.floor(Date.now() / 1000)
    const payload = {
      externalProjectId: init.projectExternalId,
      externalUserId: `${init.tenantId}:${init.userId}`,
      firstName: init.firstName,
      lastName: init.lastName,
      iat: now,
      exp: now + ttl,
    }
    return jwtSign(payload, this.config.jwtSecret)
  }

  /**
   * Low-level: fire an Activepieces flow directly by its AP id.
   * Most callers should use runWorkflow(workflowId, …) below, which
   * also writes a canonical WorkflowExecution row.
   */
  static async runFlow(init: RunFlowInit): Promise<{ ok: boolean; runId?: string }> {
    this.logModeOnce()
    if (this.mode === 'inline') {
      logger.info(`[automations] (inline) runFlow ${init.flowId}`, init.payload as Error)
      return { ok: true, runId: `inline_${Date.now()}` }
    }
    const res = await fetch(`${this.config.url}/api/v1/flow-runs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey}`,
        ...(init.idempotencyKey ? { 'Idempotency-Key': init.idempotencyKey } : {}),
      },
      body: JSON.stringify({ flowId: init.flowId, payload: init.payload }),
    })
    if (!res.ok) {
      throw new Error(`[automations] runFlow failed: ${res.status} ${await res.text().catch(() => '')}`)
    }
    const json = (await res.json().catch(() => ({}))) as { id?: string }
    return { ok: true, runId: json.id }
  }

  // ─── High-level: Workflow rows as the system of record ───────────────
  //
  // Buildlish's canonical automation primitive is the `Workflow` model
  // from modules/workflow. Activepieces is the *editor + executor*; the
  // mapping is a 1:1 reference stored in Workflow.settings.activepiecesFlowId.
  //
  // Modules call createWorkflow / runWorkflow — never the raw flow APIs
  // — so the existing workflow admin UI shows the truth and other code
  // (audit, search, RBAC) keeps working.

  /**
   * Create a Buildlish Workflow row backed by a new Activepieces flow.
   * The AP flow id is stored in settings.activepiecesFlowId so the
   * embedded builder iframe knows what to render for this row.
   */
  static async createWorkflow(init: CreateWorkflowInit): Promise<{ workflowId: string; activepiecesFlowId?: string }> {
    this.logModeOnce()
    let activepiecesFlowId: string | undefined
    if (this.mode === 'remote') {
      const res = await fetch(`${this.config.url}/api/v1/flows`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          displayName: init.name,
          projectId: init.projectExternalId || init.tenantId,
        }),
      })
      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as { id?: string }
        activepiecesFlowId = json.id
      } else {
        logger.warn(
          `[automations] createWorkflow: AP flow creation returned ${res.status}; storing Workflow row anyway`,
        )
      }
    }

    const wf: any = await (Workflow as any).create({
      name: init.name,
      code: init.code,
      description: init.description,
      tags: init.tags,
      nodes: [],
      edges: [],
      triggerType: init.triggerType || 'manual',
      triggerConfig: init.triggerConfig,
      status: 'draft',
      settings: {
        ...(init.settings || {}),
        activepiecesFlowId,
        tenantId: init.tenantId,
      },
    })
    return { workflowId: String(wf.id), activepiecesFlowId }
  }

  /**
   * Fire a Buildlish Workflow. Inserts a WorkflowExecution row (system
   * of record), then dispatches to Activepieces if the workflow has an
   * AP flow id. Returns the execution id.
   */
  static async runWorkflow(
    workflowId: string,
    payload?: unknown,
    triggeredBy: WorkflowExecTrigger = 'manual',
    triggeredByUserId?: string,
  ): Promise<{ executionId: string }> {
    this.logModeOnce()
    const wf: any = await (Workflow as any).findById(workflowId)
    if (!wf) throw new Error(`[automations] workflow "${workflowId}" not found`)

    const exec: any = await (WorkflowExecution as any).create({
      workflowId,
      status: 'pending',
      triggeredBy,
      triggeredByUserId,
      inputData: payload ?? {},
      startedAt: new Date().toISOString(),
      workflowSnapshot: { nodes: wf.nodes, edges: wf.edges, settings: wf.settings },
    })

    const apFlowId = wf.settings?.activepiecesFlowId
    if (!apFlowId || this.mode === 'inline') {
      // Nothing to dispatch to. Mark as success-with-noop if there
      // really is no executor; the existing modules/workflow runner
      // may also pick this up depending on its config.
      await (WorkflowExecution as any).update(exec.id, {
        status: this.mode === 'inline' ? 'success' : 'pending',
        completedAt: this.mode === 'inline' ? new Date().toISOString() : null,
        outputData: this.mode === 'inline' ? { note: 'inline mode — no executor ran' } : null,
      })
      return { executionId: String(exec.id) }
    }

    try {
      await (WorkflowExecution as any).update(exec.id, { status: 'running' })
      const out = await this.runFlow({
        flowId: apFlowId,
        payload,
        idempotencyKey: String(exec.id),
      })
      // Activepieces runs are async — the AP webhook (POST
      // /api/automations/execution-callback) updates the row when the
      // flow finishes. Here we just record we handed off cleanly.
      await (WorkflowExecution as any).update(exec.id, {
        outputData: { activepiecesRunId: out.runId },
      })
      return { executionId: String(exec.id) }
    } catch (err) {
      await (WorkflowExecution as any).update(exec.id, {
        status: 'failed',
        errorMessage: (err as Error).message,
        completedAt: new Date().toISOString(),
      })
      throw err
    }
  }

  /** Activepieces calls this when a flow finishes (via the
   *  /api/automations/execution-callback HTTP route). */
  static async _completeExecution(
    executionId: string,
    outcome: { status: 'success' | 'failed'; output?: unknown; error?: string; nodeId?: string },
  ): Promise<void> {
    await (WorkflowExecution as any).update(executionId, {
      status: outcome.status,
      outputData: outcome.output ?? null,
      errorMessage: outcome.error ?? null,
      errorNodeId: outcome.nodeId ?? null,
      completedAt: new Date().toISOString(),
    })
  }

  /** Recent executions for one workflow, newest first. */
  static async listExecutions(workflowId: string, limit = 20): Promise<unknown[]> {
    return (await (WorkflowExecution as any).findAll({
      where: { workflowId },
      orderBy: [{ column: 'created_at', direction: 'DESC' }],
      limit,
    })) as unknown[]
  }

  /**
   * Recommended pattern: every Buildlish event for a tenant fans out
   * to one "Buildlish event bus" webhook in their Activepieces project.
   * Their flows subscribe with filters like
   *
   *   trigger: buildlish.event ⇒ filter event = "invoice.paid"
   *
   * One delivery target per tenant keeps Activepieces side clean and
   * lets the customer build N flows without touching Buildlish config.
   */
  static async dispatchEvent(tenantId: string, event: string, payload: unknown): Promise<void> {
    this.logModeOnce()
    const url = this.eventWebhooks.get(tenantId)
    if (this.mode === 'inline' || !url) {
      logger.info(`[automations] (${this.mode}) dispatchEvent tenant=${tenantId} event=${event}`)
      return
    }
    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, payload, ts: new Date().toISOString() }),
      })
    } catch (err) {
      logger.warn(`[automations] dispatchEvent for ${tenantId} failed`, err as Error)
    }
  }

  /** Set the tenant's event-bus webhook URL (called once per tenant). */
  static setEventWebhook(tenantId: string, url: string): void {
    this.eventWebhooks.set(tenantId, url)
  }

  /** Publish a piece so it appears in the customer's flow builder.
   *  Stored in-process for now — the next deploy pushes the latest set
   *  to Activepieces via the pieces metadata endpoint. */
  static registerPiece(piece: PieceManifest): void {
    this.pieces.set(piece.name, piece)
    logger.info(`[automations] piece "${piece.name}" registered (${piece.actions.length} actions, ${piece.triggers.length} triggers)`)
  }

  /** All registered pieces — for the admin UI and for the publish job. */
  static listPieces(): PieceManifest[] {
    return Array.from(this.pieces.values())
  }

  /**
   * Execute a registered action by piece+action name. Called by the
   * `/api/automations/run-action` HTTP route that Activepieces hits
   * during a flow run.
   */
  static async invokeAction(
    pieceName: string,
    actionName: string,
    inputs: Record<string, unknown>,
    ctx: { tenantId: string; userId?: string },
  ): Promise<unknown> {
    const piece = this.pieces.get(pieceName)
    if (!piece) throw new Error(`[automations] unknown piece "${pieceName}"`)
    const action = piece.actions.find((a) => a.name === actionName)
    if (!action) throw new Error(`[automations] unknown action "${pieceName}.${actionName}"`)
    return await action.handler(inputs, ctx)
  }

  static getMode(): Mode {
    return this.mode
  }

  static async healthcheck(): Promise<{ mode: Mode; ok: boolean; detail?: string }> {
    if (this.mode === 'inline') return { mode: 'inline', ok: true }
    try {
      const res = await fetch(`${this.config.url}/api/v1/flags`, {
        headers: { Authorization: `Bearer ${this.config.apiKey}` },
      })
      return { mode: 'remote', ok: res.ok, detail: res.ok ? undefined : `${res.status}` }
    } catch (err) {
      return { mode: 'remote', ok: false, detail: (err as Error).message }
    }
  }

  static _resetForTests(): void {
    this.mode = 'inline'
    this.pieces.clear()
    this.eventWebhooks.clear()
    this.modeLogged = false
  }

  private static logModeOnce(): void {
    if (this.modeLogged) return
    this.modeLogged = true
    if (this.mode === 'inline') {
      logger.info('[automations] running in INLINE mode (ACTIVEPIECES_URL unset) — embed tokens are stubs, flows do not actually run')
    } else {
      logger.info(`[automations] running in REMOTE mode → ${this.config.url}`)
    }
  }
}

/**
 * Minimal HS256 JWT signer. Avoids a dependency on `jsonwebtoken` for
 * this single call site. Output is a standard three-segment JWT:
 *   base64url(header).base64url(payload).base64url(hmac-sha256(...))
 */
function jwtSign(payload: Record<string, unknown>, secret: string): string {
  const header = { alg: 'HS256', typ: 'JWT' }
  const enc = (obj: unknown): string =>
    Buffer.from(JSON.stringify(obj))
      .toString('base64')
      .replace(/=+$/, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
  const head = enc(header)
  const body = enc(payload)
  const sig = createHmac('sha256', secret)
    .update(`${head}.${body}`)
    .digest('base64')
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
  return `${head}.${body}.${sig}`
}
