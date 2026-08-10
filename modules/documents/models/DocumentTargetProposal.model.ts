import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentTargetProposal — staged write proposed by a DocumentTargetMapping
 * with `requireApproval=true` or `mode='staging'`.
 *
 * Instead of writing directly into the target table, the runner serialises
 * the intended payload here and surfaces it in an admin review queue. An
 * approver clicks Accept → the row is written / updated; Reject → the
 * proposal is discarded with a reason. Same shape regardless of target
 * table — review UX is one screen, not one per target.
 */
@Model({
  tableName: 'doc_target_proposals',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentTargetProposal extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80 },                                        // DTP-2026-XXXXXX

    documentId: { type: 'uuid', required: true, reference: { table: 'doc_documents', field: 'id', onDelete: 'CASCADE' } },
    mappingId: { type: 'uuid', required: true, reference: { table: 'doc_target_mappings', field: 'id', onDelete: 'CASCADE' } },

    targetModel: { type: 'string', required: true, length: 100 },
    targetRecordId: { type: 'uuid' },                                            // null for create proposals
    proposedAction: {
      type: 'enum',
      enumName: 'doc_target_proposal_action_enum',
      enum: ['create', 'update'],
      required: true,
    },

    payload: { type: 'jsonb', required: true },                                  // intended column values
    childPayloads: { type: 'jsonb' },                                            // [{targetChildModel, rows: [...]}]
    diff: { type: 'jsonb' },                                                     // {column: {from, to}} for updates

    state: {
      type: 'enum',
      enumName: 'doc_target_proposal_state_enum',
      enum: ['pending', 'approved', 'rejected', 'applied', 'failed', 'superseded'],
      required: true,
      default: 'pending',
    },
    reviewedAt: { type: 'timestamptz' },
    reviewedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewNotes: { type: 'string', length: 1000 },
    appliedAt: { type: 'timestamptz' },
    errorMessage: { type: 'string', length: 1000 },
  }

  static indexes = [
    { columns: ['documentId'] },
    { columns: ['mappingId'] },
    { columns: ['targetModel', 'targetRecordId'] },
    { columns: ['state'] },
  ]

  // ─── Server actions ─────────────────────────────────────────────

  /**
   * Approve and apply selected proposals — each runs through
   * applyProposal() which performs the actual create/update on the
   * target table and emits documents:target_proposal_applied.
   */
  static async actionApply(ids: string[]) {
    const { applyProposal } = await import('../src/targetMapping')
    let applied = 0, failed = 0
    for (const id of ids) {
      try { await applyProposal(id); applied++ }
      catch { failed++ }
    }
    return {
      effect: 'notification' as const,
      type: failed === 0 ? 'success' : 'warning',
      title: 'Proposals applied',
      message: `Applied ${applied} / ${ids.length}${failed ? ` — ${failed} failed` : ''}.`,
    }
  }

  /**
   * Reject selected proposals. Marks state='rejected' and skips the
   * target write.
   */
  static async actionReject(ids: string[]) {
    const { rejectProposal } = await import('../src/targetMapping')
    for (const id of ids) {
      try { await rejectProposal(id, undefined, 'Rejected via list action') } catch {}
    }
    return {
      effect: 'notification' as const,
      type: 'info',
      title: 'Proposals rejected',
      message: `Rejected ${ids.length} proposal${ids.length === 1 ? '' : 's'}.`,
    }
  }
}
