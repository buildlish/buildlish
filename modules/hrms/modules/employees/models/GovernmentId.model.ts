import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Government ID — per-employee, per-country identifier (SSN, Aadhaar,
 * Iqama, Emirates ID, NI number, PAN, EIN). Expiry tracking fires
 * `government_id:expiring` events for the documents reminder flow.
 * Critical for legal compliance + payroll registration + visa.
 */
@Model({
  tableName: 'hr_government_ids',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class GovernmentId extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    idKind: {
      type: 'enum',
      enumName: 'hr_gov_id_kind_enum',
      enum: ['ssn_us', 'ein_us', 'green_card_us', 'sin_canada', 'ni_uk', 'utr_uk', 'tfn_australia', 'aadhaar_india', 'pan_india', 'uan_india', 'esi_india', 'pf_india', 'iqama_ksa', 'emirates_id_uae', 'qid_qatar', 'cpr_bahrain', 'civil_id_kuwait', 'crs_oman', 'passport', 'visa', 'work_permit', 'driving_licence', 'national_id_other', 'tax_id_other', 'gosi_ksa', 'cbms_other', 'birth_certificate', 'other'],
      required: true,
    },
    issuingCountry: { type: 'string', length: 5, required: true },
    issuingAuthority: { type: 'string', length: 300 },

    idNumber: { type: 'string', required: true, length: 200 },
    idNumberMasked: { type: 'string', length: 200 },
    isPrimary: { type: 'boolean', default: false },

    issueDate: { type: 'date' },
    expiryDate: { type: 'date' },
    isLifetime: { type: 'boolean', default: false },

    nameOnId: { type: 'string', length: 300 },
    placeOfIssue: { type: 'string', length: 200 },

    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    documentScanUrl: { type: 'string', length: 500 },
    additionalScanUrls: { type: 'jsonb' },

    isVerified: { type: 'boolean', default: false },
    verifiedAt: { type: 'datetime' },
    verifiedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    verificationProvider: { type: 'string', length: 100 },
    verificationReference: { type: 'string', length: 200 },

    expiryReminderDays: { type: 'integer', default: 60 },
    lastReminderSentAt: { type: 'datetime' },
    reminderCount: { type: 'integer', default: 0 },

    relatedVisaSponsorshipKind: { type: 'string', length: 100 },
    requiredForPayroll: { type: 'boolean', default: false },
    requiredForCompliance: { type: 'boolean', default: false },

    state: {
      type: 'enum',
      enumName: 'hr_gov_id_state_enum',
      enum: ['active', 'expiring_soon', 'expired', 'lost', 'replaced', 'revoked', 'archived'],
      default: 'active',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'idKind'] },
    { columns: ['issuingCountry'] },
    { columns: ['expiryDate'] },
    { columns: ['state'] },
  ]

  static async actionMarkExpired(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state === 'expired') continue
      await (this as any).update(id, { state: 'expired' })
      eventBus.emit('government_id:expired', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} ID(s) marked expired`, type: 'warning' as const }
  }

  static async actionMarkVerified(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.isVerified) continue
      await (this as any).update(id, { isVerified: true, verifiedAt: new Date() })
      eventBus.emit('government_id:verified', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} ID(s) verified`, type: 'success' as const }
  }
}
