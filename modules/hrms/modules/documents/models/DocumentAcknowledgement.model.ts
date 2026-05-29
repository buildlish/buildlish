import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Document acknowledgement — proof that an employee has read + agreed
 * to a policy / NDA / increment letter. Captures the user agent, IP,
 * timestamp and the document version so a future policy update doesn't
 * erase the audit trail of "what they signed back then".
 */
@Model({
  tableName: 'hr_document_acknowledgements',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentAcknowledgement extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    documentId: { type: 'uuid', required: true, reference: { table: 'hr_documents', field: 'id', onDelete: 'CASCADE' } },
    documentVersion: { type: 'integer' },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    acknowledgedAt: { type: 'datetime' },
    declinedAt: { type: 'datetime' },
    method: {
      type: 'enum',
      enumName: 'hr_doc_ack_method_enum',
      enum: ['click_through', 'typed_name', 'drawn_signature', 'esign', 'paper_scan', 'video', 'biometric'],
      default: 'click_through',
    },

    typedName: { type: 'string', length: 200 },
    signatureUrl: { type: 'string', length: 500 },
    ipAddress: { type: 'string', length: 60 },
    userAgent: { type: 'string', length: 500 },
    geoLocation: { type: 'jsonb' },

    comment: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_doc_ack_state_enum',
      enum: ['pending', 'acknowledged', 'declined', 'expired', 'revoked'],
      default: 'pending',
      required: true,
    },
  }

  static indexes = [
    { columns: ['documentId', 'employeeId'] },
    { columns: ['employeeId', 'acknowledgedAt'] },
    { columns: ['state'] },
  ]

  static async actionAcknowledge(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'acknowledged') continue
      await (this as any).update(id, { state: 'acknowledged', acknowledgedAt: new Date() })
      eventBus.emit('doc_acknowledgement:acknowledged', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} acknowledgement(s) recorded`, type: 'success' as const }
  }
}
