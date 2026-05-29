import { BaseModel, Model } from '@buildlish/core'

/**
 * Certification — the canonical credential (PMP, AWS Solutions Architect,
 * internal "Sales Pro Tier 3"). Tied optionally to a course that
 * awards it on completion. The per-employee instance is
 * `hr_employee_certifications`.
 */
@Model({
  tableName: 'hr_certifications',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Certification extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    certificationType: {
      type: 'enum',
      enumName: 'hr_certification_type_enum',
      enum: ['internal', 'industry', 'vendor', 'regulatory', 'safety', 'language', 'other'],
      default: 'internal',
    },

    issuingBody: { type: 'string', length: 300 },
    issuingCountry: { type: 'string', length: 5 },
    isRegulatory: { type: 'boolean', default: false },

    expiryMonths: { type: 'integer' },
    requiresRenewal: { type: 'boolean', default: false },
    renewalReminderDays: { type: 'integer', default: 90 },

    badgeImageUrl: { type: 'string', length: 500 },
    verifyUrl: { type: 'string', length: 500 },
    awardingCourseId: { type: 'uuid', reference: { table: 'hr_courses', field: 'id', onDelete: 'SET NULL' } },

    skillOutcomes: { type: 'jsonb' },
    eligibleJobPositionIds: { type: 'jsonb' },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['certificationType'] },
  ]
}
