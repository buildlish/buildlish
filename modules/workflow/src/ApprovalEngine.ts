import { logger } from '@buildlish/core'
import { evaluate, type ExprContext } from './ExpressionEngineV2'
import { AuditLogger } from './AuditLogger'

/**
 * ApprovalEngine — request, resolve, decide, delegate, escalate.
 *
 * Acts on `workflow_approvals` rows. Resolves approvers from one of:
 *   - static_users: [uid, ...]
 *   - role: "finance_approver"
 *   - manager_chain: { startFrom: "record.owner_id", maxLevels: 3 }
 *   - department_role: { department: "record.cost_center", role: "controller" }
 *   - expression: "<expr returning uid | [uid, ...]>"
 *
 * Quorum modes:
 *   - first_response   — first decision wins
 *   - all_must_approve — sequential; any reject fails fast
 *   - quorum_of_n      — parallel; N approvals needed
 *
 * On final decision, resumes the workflow execution that requested the
 * approval (executor sees a `routeTo` value matching the decision).
 */

export type ApproverRule =
  | { type: 'static_users'; userIds: string[] }
  | { type: 'role'; role: string }
  | { type: 'manager_chain'; startFrom: string; maxLevels?: number }
  | { type: 'department_role'; department: string; role: string }
  | { type: 'expression'; expression: string }

export interface RequestApprovalArgs {
  executionId: string
  workflowNodeId: string
  subjectModel?: string
  subjectId?: string
  subjectDisplay?: string
  level?: number
  mode?: 'first_response' | 'all_must_approve' | 'quorum_of_n'
  quorumRequired?: number
  approverRule: ApproverRule
  dueAt?: string
  escalationTargetRule?: ApproverRule
  payloadSnapshot?: any
  lineItems?: Array<{ id: string; label?: string; amount?: number }>
}

export interface DecideArgs {
  decision: 'approved' | 'rejected' | 'returned' | 'auto_approved'
  comment?: string
  decidedByUserId?: string
  lineDecisions?: Array<{ id: string; decision: string; comment?: string }>
}

export interface DelegateArgs {
  toUserId: string
  comment?: string
  byUserId?: string
  until?: string
}

export class ApprovalEngine {
  static async request(args: RequestApprovalArgs): Promise<{ id: string; assigneeUserIds: string[] }> {
    const { WorkflowApproval } = await import('../models/WorkflowApproval.model')

    const ctx = await buildExprContext({
      subjectModel: args.subjectModel,
      subjectId: args.subjectId,
    })

    const assignees = await this.resolveApprovers(args.approverRule, ctx)
    if (assignees.length === 0) {
      throw new Error('ApprovalEngine: no approvers resolved')
    }

    // Apply delegation: if any assignee currently delegates, swap the row.
    const resolvedAssignees: string[] = []
    const delegationMap: Record<string, string> = {}
    for (const uid of assignees) {
      const delegate = await this.activeDelegate(uid)
      if (delegate && delegate !== uid) {
        delegationMap[uid] = delegate
        resolvedAssignees.push(delegate)
      } else {
        resolvedAssignees.push(uid)
      }
    }

    const row: any = await WorkflowApproval.create({
      executionId: args.executionId,
      workflowNodeId: args.workflowNodeId,
      subjectModel: args.subjectModel || null,
      subjectId: args.subjectId || null,
      subjectDisplay: args.subjectDisplay || null,
      level: args.level || 1,
      mode: args.mode || 'first_response',
      quorumRequired: args.quorumRequired || 1,
      quorumReceived: 0,
      assigneeUserIds: resolvedAssignees,
      dueAt: args.dueAt || null,
      decision: 'pending',
      payloadSnapshot: args.payloadSnapshot || null,
      lineDecisions: args.lineItems ? args.lineItems.map(l => ({ id: l.id, label: l.label, decision: 'pending' })) : null,
      resumesExecution: true,
    })

    await AuditLogger.log({
      eventType: 'approval_requested',
      subjectModel: args.subjectModel,
      subjectId: args.subjectId,
      executionId: args.executionId,
      nodeId: args.workflowNodeId,
      payload: {
        approvalId: row.id,
        assigneeUserIds: resolvedAssignees,
        delegationMap,
        mode: args.mode || 'first_response',
        quorumRequired: args.quorumRequired || 1,
        dueAt: args.dueAt,
      },
      chatter: args.subjectModel && args.subjectId ? {
        body: `[Workflow] Approval requested — level ${args.level || 1}, ${resolvedAssignees.length} assignee(s).`,
        subject: 'Approval requested',
      } : undefined,
    })

    // Notify assignees (best effort)
    this.notify(resolvedAssignees, row.id, args.subjectDisplay).catch(() => {})

    // Schedule the escalation tick as a durable queue job. Survives
    // gateway restarts (unlike the 30s in-process poller in
    // WorkflowScheduler — that poller stays as a safety net for old
    // rows / DLQ events). Idempotent on the approval id so a re-run
    // of `request()` for the same row doesn't double-schedule.
    if (args.dueAt) {
      this.scheduleEscalationJob(row.id, args.dueAt).catch((err: any) =>
        logger.warn(`[ApprovalEngine] escalation enqueue skipped for ${row.id}: ${err?.message || err}`)
      )
    }

    return { id: row.id, assigneeUserIds: resolvedAssignees }
  }

  /**
   * Enqueue a durable escalation tick. Lives in queue_jobs so it
   * survives gateway restarts and runs on whichever worker picks it
   * up. Idempotency key = `approval:escalate:${approvalId}` so a
   * second `request()` call for the same row is a no-op.
   *
   * The handler is registered by WorkflowModule.initialize() against
   * jobType='workflow_escalation' and calls back into
   * `escalateApproval(approvalId)`.
   */
  private static async scheduleEscalationJob(approvalId: string, dueAt: string): Promise<void> {
    try {
      const { QueueProcessor } = await import('@buildlish/module-queue')
      await QueueProcessor.enqueue({
        name: `Escalate approval ${approvalId}`,
        jobType: 'workflow_escalation',
        payload: { approvalId },
        queue: 'workflow',
        priority: 20,
        scheduledAt: new Date(dueAt).toISOString(),
        idempotencyKey: `approval:escalate:${approvalId}`,
        idempotencyWindowSec: 60 * 60 * 24 * 30, // 30 days — covers the longest realistic SLA
        maxAttempts: 3,
        backoffStrategy: 'exponential',
        module: 'workflow',
        referenceModel: 'workflow_approvals',
        referenceId: approvalId,
      })
    } catch (err: any) {
      // Queue module isn't installed or hasn't loaded yet — the
      // WorkflowScheduler 30s poller will catch the escalation later.
      logger.debug(`[ApprovalEngine] queue unavailable for ${approvalId}: ${err?.message || err}`)
    }
  }

  static async decide(approvalId: string, args: DecideArgs): Promise<{ status: string; final: boolean }> {
    const { WorkflowApproval } = await import('../models/WorkflowApproval.model')
    const row: any = await WorkflowApproval.findById(approvalId)
    if (!row) throw new Error(`Approval ${approvalId} not found`)
    if (row.decision !== 'pending') {
      return { status: row.decision, final: true }
    }

    // Authorization: decider must be among current assignees (or a superuser path)
    if (args.decidedByUserId && Array.isArray(row.assigneeUserIds)) {
      const eligible = (row.assigneeUserIds as string[]).includes(args.decidedByUserId)
      if (!eligible) throw new Error(`User ${args.decidedByUserId} is not an assignee of approval ${approvalId}`)
    }

    let nextDecision = args.decision
    let final = true

    if (row.mode === 'quorum_of_n' && args.decision === 'approved') {
      const newQuorum = (row.quorumReceived || 0) + 1
      if (newQuorum < (row.quorumRequired || 1)) {
        await WorkflowApproval.update(approvalId, {
          quorumReceived: newQuorum,
          comment: appendComment(row.comment, args.comment, args.decidedByUserId),
        })
        await AuditLogger.log({
          eventType: 'approval_decided',
          subjectModel: row.subjectModel,
          subjectId: row.subjectId,
          executionId: row.executionId,
          nodeId: row.workflowNodeId,
          actorUserId: args.decidedByUserId || null,
          payload: { approvalId, decision: 'approved (partial)', quorum: `${newQuorum}/${row.quorumRequired}` },
        })
        return { status: 'pending', final: false }
      }
    }

    await WorkflowApproval.update(approvalId, {
      decision: nextDecision,
      decidedAt: new Date().toISOString(),
      decidedByUserId: args.decidedByUserId || null,
      comment: appendComment(row.comment, args.comment, args.decidedByUserId),
      lineDecisions: args.lineDecisions || row.lineDecisions,
    })

    await AuditLogger.log({
      eventType: 'approval_decided',
      subjectModel: row.subjectModel,
      subjectId: row.subjectId,
      executionId: row.executionId,
      nodeId: row.workflowNodeId,
      actorUserId: args.decidedByUserId || null,
      payload: { approvalId, decision: nextDecision, comment: args.comment },
      chatter: row.subjectModel && row.subjectId ? {
        body: `[Workflow] Approval **${nextDecision}** — ${args.comment || '(no comment)'}.`,
        subject: `Approval ${nextDecision}`,
      } : undefined,
    })

    // Trigger workflow resumption
    if (row.resumesExecution) {
      this.resumeWorkflow(row.executionId).catch(err =>
        logger.error(`[ApprovalEngine] resume failed for execution ${row.executionId}:`, err)
      )
    }
    return { status: nextDecision, final }
  }

  static async delegate(approvalId: string, args: DelegateArgs): Promise<void> {
    const { WorkflowApproval } = await import('../models/WorkflowApproval.model')
    const row: any = await WorkflowApproval.findById(approvalId)
    if (!row) throw new Error(`Approval ${approvalId} not found`)
    if (row.decision !== 'pending') throw new Error(`Approval ${approvalId} already decided`)

    const newAssignees = Array.from(new Set([...(row.assigneeUserIds || []), args.toUserId]))
    await WorkflowApproval.update(approvalId, {
      assigneeUserIds: newAssignees,
      delegatedFromUserId: args.byUserId || null,
      delegatedToUserId: args.toUserId,
    })

    await AuditLogger.log({
      eventType: 'approval_delegated',
      subjectModel: row.subjectModel,
      subjectId: row.subjectId,
      executionId: row.executionId,
      nodeId: row.workflowNodeId,
      actorUserId: args.byUserId || null,
      payload: { approvalId, toUserId: args.toUserId, comment: args.comment },
      chatter: row.subjectModel && row.subjectId ? {
        body: `[Workflow] Approval delegated to user ${args.toUserId}.`,
      } : undefined,
    })
  }

  /**
   * Periodic sweep — escalate approvals past their due date.
   * Called by WorkflowScheduler tick AS A SAFETY NET. The primary
   * escalation path is the durable queue job enqueued by `request()`
   * at the same `dueAt`; this sweep catches any approvals whose job
   * was lost (older rows pre-queue-integration, manual DB inserts,
   * or job DLQ events).
   */
  static async escalateOverdue(): Promise<{ escalated: number }> {
    const { db } = await import('@buildlish/core')
    const rows: any[] = await db.getMany<any>(
      `SELECT id
       FROM workflow_approvals
       WHERE decision = 'pending'
         AND dueat IS NOT NULL
         AND dueat <= NOW()
         AND escalatedat IS NULL
       LIMIT 50`
    ).catch(() => [] as any[])

    let n = 0
    for (const r of rows) {
      const ok = await this.escalateApproval(r.id).catch((err) => {
        logger.warn(`[ApprovalEngine] sweep escalation failed for ${r.id}: ${err?.message || err}`)
        return false
      })
      if (ok) n++
    }
    return { escalated: n }
  }

  /**
   * Escalate a single approval row. Used by both the sweep above
   * AND by the queue-job handler (`workflow_escalation` job type).
   * Idempotent: a row that has already escalated short-circuits with
   * `false` so a re-fired job doesn't double-add the escalation
   * target or write a second audit event.
   */
  static async escalateApproval(approvalId: string): Promise<boolean> {
    const { WorkflowApproval } = await import('../models/WorkflowApproval.model')
    const r: any = await WorkflowApproval.findById(approvalId)
    if (!r) return false
    if (r.decision !== 'pending') return false   // already resolved — nothing to escalate
    if (r.escalatedAt) return false              // already escalated — idempotency guard
    if (r.dueAt && new Date(r.dueAt).getTime() > Date.now()) return false  // not yet due

    const assignees: string[] = Array.isArray(r.assigneeUserIds) ? r.assigneeUserIds : []
    const escalate = await this.findEscalationTarget(assignees)
    if (!escalate) return false

    const newAssignees = Array.from(new Set([...assignees, escalate]))
    await WorkflowApproval.update(r.id, {
      assigneeUserIds: newAssignees,
      escalatedAt: new Date().toISOString(),
      escalatedToUserId: escalate,
    })
    await AuditLogger.log({
      eventType: 'approval_escalated',
      subjectModel: r.subjectModel,
      subjectId: r.subjectId,
      executionId: r.executionId,
      nodeId: r.workflowNodeId,
      payload: { approvalId: r.id, escalatedTo: escalate },
    })
    // Best-effort notify of the new assignee.
    this.notify([escalate], r.id, r.subjectDisplay).catch(() => {})
    return true
  }

  // ─────────────────────────────────────────────────────────────────
  // Resolution
  // ─────────────────────────────────────────────────────────────────

  static async resolveApprovers(rule: ApproverRule, ctx: ExprContext): Promise<string[]> {
    if (rule.type === 'static_users') return rule.userIds.filter(Boolean)

    if (rule.type === 'expression') {
      const v = evaluate(rule.expression, ctx)
      if (Array.isArray(v)) return v.filter(x => typeof x === 'string')
      if (typeof v === 'string') return [v]
      return []
    }

    if (rule.type === 'manager_chain') {
      const startId = typeof rule.startFrom === 'string' && rule.startFrom.includes('.')
        ? evaluate(rule.startFrom, ctx)
        : rule.startFrom
      if (!startId) return []
      const chain = await this.walkManagerChain(String(startId), rule.maxLevels ?? 3)
      return chain
    }

    if (rule.type === 'role') {
      return await this.usersWithRole(rule.role)
    }

    if (rule.type === 'department_role') {
      const dept = typeof rule.department === 'string' && rule.department.includes('.')
        ? evaluate(rule.department, ctx)
        : rule.department
      return await this.usersWithRoleInDepartment(rule.role, String(dept))
    }

    return []
  }

  private static async walkManagerChain(userId: string, maxLevels: number): Promise<string[]> {
    const { db } = await import('@buildlish/core')
    const out: string[] = []
    let current = userId
    for (let i = 0; i < maxLevels; i++) {
      const rows: any[] = await db.getMany<any>(
        `SELECT "managerid" FROM users WHERE id = $1 LIMIT 1`,
        [current],
      ).catch(() => [])
      const next = rows[0]?.managerid
      if (!next || out.includes(next)) break
      out.push(next)
      current = next
    }
    return out
  }

  private static async usersWithRole(role: string): Promise<string[]> {
    const { db } = await import('@buildlish/core')
    const rows: any[] = await db.getMany<any>(
      `SELECT id FROM users WHERE roles::jsonb @> $1::jsonb AND "isactive" = true LIMIT 200`,
      [JSON.stringify([role])],
    ).catch(() => [])
    return rows.map(r => r.id)
  }

  private static async usersWithRoleInDepartment(role: string, departmentId: string): Promise<string[]> {
    const { db } = await import('@buildlish/core')
    const rows: any[] = await db.getMany<any>(
      `SELECT id FROM users WHERE roles::jsonb @> $1::jsonb AND "departmentid" = $2 AND "isactive" = true LIMIT 200`,
      [JSON.stringify([role]), departmentId],
    ).catch(() => [])
    return rows.map(r => r.id)
  }

  private static async activeDelegate(userId: string): Promise<string | null> {
    const { db } = await import('@buildlish/core')
    const rows: any[] = await db.getMany<any>(
      `SELECT "delegatetouserid", "delegateuntil" FROM users WHERE id = $1 LIMIT 1`,
      [userId],
    ).catch(() => [])
    const row = rows[0]
    if (!row?.delegatetouserid) return null
    if (row.delegateuntil && new Date(row.delegateuntil) < new Date()) return null
    return row.delegatetouserid
  }

  private static async findEscalationTarget(currentAssignees: string[]): Promise<string | null> {
    if (!Array.isArray(currentAssignees) || currentAssignees.length === 0) return null
    const chain = await this.walkManagerChain(currentAssignees[0]!, 1)
    return chain[0] || null
  }

  // ─────────────────────────────────────────────────────────────────
  // Notification + resumption
  // ─────────────────────────────────────────────────────────────────

  private static async notify(userIds: string[], approvalId: string, label?: string): Promise<void> {
    try {
      const mod = '@buildlish/module-notification'
      const notif: any = await import(/* @vite-ignore */ mod)
      if (notif.NotificationService?.createForUsers) {
        await notif.NotificationService.createForUsers(userIds, {
          title: 'Approval required',
          body: label || 'A workflow needs your decision',
          type: 'approval',
          model: 'workflow_approvals',
          record_id: approvalId,
        })
      }
    } catch { /* notification module not installed */ }
  }

  private static async resumeWorkflow(executionId: string): Promise<void> {
    const { WorkflowExecution } = await import('../models/WorkflowExecution.model')
    const exec: any = await WorkflowExecution.findById(executionId)
    if (!exec) return
    if (exec.status !== 'waiting') return
    // Mark for immediate resume (waitUntil = now); WorkflowScheduler picks it up
    await WorkflowExecution.update(executionId, {
      waitUntil: new Date(Date.now() - 1000).toISOString(),
    })
  }
}

function appendComment(prev: string | null, incoming?: string, userId?: string | null): string {
  if (!incoming) return prev || ''
  const line = `[${userId || 'system'} @ ${new Date().toISOString()}] ${incoming}`
  return prev ? prev + '\n' + line : line
}

async function buildExprContext(args: { subjectModel?: string; subjectId?: string }): Promise<ExprContext> {
  const ctx: ExprContext = { now: new Date().toISOString() }
  if (args.subjectModel && args.subjectId) {
    try {
      const { ModelRegistry } = await import('@buildlish/core')
      const ModelClass: any = ModelRegistry.get(args.subjectModel)
      if (ModelClass) {
        ctx.record = await ModelClass.findById(args.subjectId).catch(() => null)
      }
    } catch { /* ignore */ }
  }
  return ctx
}
