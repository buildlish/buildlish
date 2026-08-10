import { BaseModel, Model } from '@buildlish/core'

/**
 * HrCaseType — the catalog of case categories HR handles. Ships
 * with seed data (query, benefits question, payroll question, leave
 * clarification, grievance, harassment, whistleblower, ethics, DEI
 * concern, safety incident) and orgs add their own via config.
 */
@Model({
  tableName: 'hr_case_types',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Catalog of HR case categories. Governs default SLA, routing, confidentiality.',
    module: 'hrms.cases',
    nameField: 'name',
    summaryFields: ['code', 'name', 'category', 'defaultSeverity', 'isConfidential', 'isActive'],
  },
})
export class HrCaseType extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    icon: { type: 'string', length: 60 },
    category: {
      type: 'enum',
      enumName: 'hr_case_type_category_enum',
      enum: ['general_query', 'benefits', 'payroll', 'leave', 'attendance', 'onboarding', 'offboarding', 'expenses', 'compensation', 'career_development', 'grievance', 'harassment', 'discrimination', 'safety_incident', 'whistleblower', 'ethics_violation', 'dei_concern', 'accommodation_request', 'workplace_conflict', 'policy_question', 'it_provisioning', 'travel', 'other'],
      required: true,
    },
    defaultSeverity: {
      type: 'enum',
      enumName: 'hr_case_type_severity_enum',
      enum: ['low', 'normal', 'high', 'urgent', 'critical'],
      default: 'normal',
    },

    isConfidential: { type: 'boolean', default: false },
    isAnonymousAllowed: { type: 'boolean', default: false },
    requiresLegalReview: { type: 'boolean', default: false },
    requiresExternalReport: { type: 'boolean', default: false },
    externalReportKind: { type: 'string', length: 200 },

    defaultAssigneeRole: {
      type: 'enum',
      enumName: 'hr_case_type_assignee_role_enum',
      enum: ['hr_generalist', 'hr_business_partner', 'payroll_specialist', 'benefits_specialist', 'legal_counsel', 'chro', 'ethics_officer', 'safety_officer', 'dei_lead', 'it_admin', 'security_lead', 'ombudsperson'],
      default: 'hr_generalist',
    },
    defaultOwnerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    escalationChainEmployeeIds: { type: 'jsonb' },

    slaFirstResponseMinutes: { type: 'integer', default: 240 },
    slaResolutionHours: { type: 'integer', default: 72 },
    slaEscalationHours: { type: 'integer', default: 24 },

    isRequestable: { type: 'boolean', default: true },
    isSelfService: { type: 'boolean', default: true },
    autoAssignFromRules: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category'] },
    { columns: ['isActive'] },
  ]
}
