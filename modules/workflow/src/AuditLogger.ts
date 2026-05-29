import { logger } from '@buildlish/core'
import { createHmac } from 'node:crypto'

/**
 * AuditLogger — append-only, hash-chained audit trail.
 *
 * Every transition, approval decision, escalation, override, and node
 * failure becomes a row in `workflow_audit_events`. Each row carries
 * `prevHash` (HMAC of the previous row's hash for the same subject) and
 * its own `hash`, so a missing or mutated row breaks the chain and is
 * detectable by an auditor.
 *
 * Also posts a human-readable line to the subject record's chatter
 * via mail.MailService — best-effort, never blocks.
 */
export type AuditEventType =
  | 'state_transition'
  | 'approval_requested'
  | 'approval_decided'
  | 'approval_delegated'
  | 'approval_escalated'
  | 'node_failed'
  | 'workflow_started'
  | 'workflow_completed'
  | 'workflow_cancelled'
  | 'override_applied'
  | 'budget_exceeded'

export interface AuditEvent {
  eventType: AuditEventType
  subjectModel?: string | null
  subjectId?: string | null
  workflowId?: string | null
  workflowCode?: string | null
  executionId?: string | null
  nodeId?: string | null
  actorUserId?: string | null
  actorRoleCode?: string | null
  fromState?: string | null
  toState?: string | null
  payload?: any
  // chatter post (optional human-readable line)
  chatter?: { body: string; subject?: string }
}

export class AuditLogger {
  private static auditKey(): string {
    return process.env.WORKFLOW_AUDIT_KEY || process.env.WORKFLOW_ENCRYPTION_KEY || 'dev-audit-key-change-me'
  }

  static async log(event: AuditEvent): Promise<{ id: string; hash: string }> {
    const { WorkflowAuditEvent } = await import('../models/WorkflowAuditEvent.model')

    // Find previous hash for this subject (or workflow if no subject)
    let prevHash = ''
    try {
      const where: Record<string, any> = {}
      if (event.subjectModel && event.subjectId) {
        where.subjectModel = event.subjectModel
        where.subjectId = event.subjectId
      } else if (event.executionId) {
        where.executionId = event.executionId
      }
      const prior: any[] = await (WorkflowAuditEvent as any).findAll({
        where,
        orderBy: [{ field: 'created_at', direction: 'desc' }],
        limit: 1,
      }).catch(() => [])
      if (prior.length > 0) prevHash = prior[0].hash || ''
    } catch { /* first event */ }

    const payloadJson = stableJson({
      eventType: event.eventType,
      subjectModel: event.subjectModel || null,
      subjectId: event.subjectId || null,
      workflowId: event.workflowId || null,
      workflowCode: event.workflowCode || null,
      executionId: event.executionId || null,
      nodeId: event.nodeId || null,
      actorUserId: event.actorUserId || null,
      fromState: event.fromState || null,
      toState: event.toState || null,
      payload: event.payload || null,
      ts: new Date().toISOString(),
    })
    const hash = createHmac('sha256', this.auditKey()).update(prevHash + payloadJson).digest('hex')

    const row: any = await WorkflowAuditEvent.create({
      eventType: event.eventType,
      subjectModel: event.subjectModel || null,
      subjectId: event.subjectId || null,
      workflowId: event.workflowId || null,
      workflowCode: event.workflowCode || null,
      executionId: event.executionId || null,
      nodeId: event.nodeId || null,
      actorUserId: event.actorUserId || null,
      actorRoleCode: event.actorRoleCode || null,
      fromState: event.fromState || null,
      toState: event.toState || null,
      payload: event.payload || null,
      prevHash,
      hash,
    })

    // Best-effort chatter post — never blocks the audit row write
    if (event.chatter && event.subjectModel && event.subjectId) {
      this.postToChatter(event.subjectModel, event.subjectId, event.chatter, event.actorUserId).catch(err => {
        logger.warn('[AuditLogger] chatter post failed', err)
      })
    }

    return { id: row.id, hash }
  }

  /**
   * Verify the hash chain for a subject. Returns the index of the first
   * tampered or missing row, or -1 if the chain is intact.
   */
  static async verifyChain(subjectModel: string, subjectId: string): Promise<number> {
    const { WorkflowAuditEvent } = await import('../models/WorkflowAuditEvent.model')
    const rows: any[] = await (WorkflowAuditEvent as any).findAll({
      where: { subjectModel, subjectId },
      orderBy: [{ field: 'created_at', direction: 'asc' }],
      limit: 5000,
    }).catch(() => [])

    let expectedPrev = ''
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]
      if ((r.prevHash || '') !== expectedPrev) return i
      const payloadJson = stableJson({
        eventType: r.eventType,
        subjectModel: r.subjectModel,
        subjectId: r.subjectId,
        workflowId: r.workflowId,
        workflowCode: r.workflowCode,
        executionId: r.executionId,
        nodeId: r.nodeId,
        actorUserId: r.actorUserId,
        fromState: r.fromState,
        toState: r.toState,
        payload: r.payload,
        ts: r.created_at || r.createdAt,
      })
      const expected = createHmac('sha256', this.auditKey()).update(expectedPrev + payloadJson).digest('hex')
      if (expected !== r.hash) return i
      expectedPrev = r.hash
    }
    return -1
  }

  private static async postToChatter(
    model: string,
    recordId: string,
    chatter: { body: string; subject?: string },
    actorUserId?: string | null,
  ): Promise<void> {
    try {
      const mailModuleId = '@buildlish/module-mail'
      const mail: any = await import(/* @vite-ignore */ mailModuleId)
      if (mail.MailService?.postMessage) {
        await mail.MailService.postMessage({
          model,
          record_id: recordId,
          body: chatter.body,
          subject: chatter.subject,
          message_type: 'notification',
          author_id: actorUserId || null,
        })
      }
    } catch { /* mail not installed; skip silently */ }
  }
}

function stableJson(obj: any): string {
  // Deterministic stringify so the hash is stable regardless of key order
  const allKeys = new Set<string>()
  JSON.stringify(obj, (k, v) => { if (k) allKeys.add(k); return v })
  return JSON.stringify(obj, Array.from(allKeys).sort())
}
