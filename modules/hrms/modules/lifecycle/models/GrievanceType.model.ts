import { BaseModel, Model } from '@buildlish/core'

/**
 * Grievance type — taxonomy of complaint categories. Carries SLA hours,
 * default investigator role and confidentiality default so HR doesn't
 * have to decide those per grievance.
 */
@Model({
  tableName: 'hr_grievance_types',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class GrievanceType extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    severity: {
      type: 'enum',
      enumName: 'hr_grievance_type_severity_enum',
      enum: ['low', 'medium', 'high', 'critical', 'protected_disclosure'],
      default: 'medium',
    },
    category: {
      type: 'enum',
      enumName: 'hr_grievance_type_category_enum',
      enum: ['workplace', 'compensation', 'manager_issue', 'harassment', 'discrimination', 'health_safety', 'policy', 'compliance', 'whistleblower', 'other'],
      default: 'workplace',
    },

    slaResponseHours: { type: 'integer', default: 24 },
    slaResolutionHours: { type: 'integer', default: 168 },

    defaultInvestigatorRole: { type: 'string', length: 100 },
    defaultIsConfidential: { type: 'boolean', default: true },
    allowsAnonymous: { type: 'boolean', default: false },

    escalateAfterHours: { type: 'integer' },
    escalateToRole: { type: 'string', length: 100 },

    isActive: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category'] },
    { columns: ['severity'] },
  ]
}
