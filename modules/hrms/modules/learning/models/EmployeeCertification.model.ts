import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Employee certification — the instance an employee actually holds.
 * Carries the credential number, verifier URL, expiry, renewal
 * tracking and the file/badge artefact. Expiry firing triggers an
 * `employee_certification:expired` event the documents module + HR
 * dashboard pick up to start renewal nudges.
 */
@Model({
  tableName: 'hr_employee_certifications',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeCertification extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    certificationId: { type: 'uuid', required: true, reference: { table: 'hr_certifications', field: 'id', onDelete: 'CASCADE' } },
    sourceEnrollmentId: { type: 'uuid', reference: { table: 'hr_learning_enrollments', field: 'id', onDelete: 'SET NULL' } },

    credentialNumber: { type: 'string', length: 200 },
    grade: { type: 'string', length: 60 },
    score: { type: 'decimal', precision: 5, scale: 2 },

    issuedAt: { type: 'date' },
    expiresAt: { type: 'date' },
    renewedAt: { type: 'date' },
    renewedFromId: { type: 'uuid', reference: { table: 'hr_employee_certifications', field: 'id', onDelete: 'SET NULL' } },

    certificateUrl: { type: 'string', length: 500 },
    badgeUrl: { type: 'string', length: 500 },
    verifierUrl: { type: 'string', length: 500 },
    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },

    verificationState: {
      type: 'enum',
      enumName: 'hr_emp_cert_verification_enum',
      enum: ['self_reported', 'pending', 'verified', 'rejected'],
      default: 'self_reported',
    },
    verifiedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    verifiedAt: { type: 'datetime' },

    reminderDays: { type: 'integer', default: 90 },
    lastReminderAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_emp_cert_state_enum',
      enum: ['active', 'expiring', 'expired', 'revoked', 'renewed'],
      default: 'active',
      required: true,
    },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['employeeId', 'certificationId'] },
    { columns: ['expiresAt'] },
    { columns: ['state'] },
  ]

  static async actionMarkExpired(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'expired') continue
      await (this as any).update(id, { state: 'expired' })
      eventBus.emit('employee_certification:expired', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} certification(s) marked expired`, type: 'warning' as const }
  }

  static async actionVerify(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.verificationState === 'verified') continue
      await (this as any).update(id, { verificationState: 'verified', verifiedAt: new Date() })
      eventBus.emit('employee_certification:verified', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} certification(s) verified`, type: 'success' as const }
  }
}
