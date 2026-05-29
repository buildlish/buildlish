import { BaseModel, Model } from '@buildlish/core'

/**
 * Document category — the hierarchical taxonomy (Personal / Statutory /
 * Contract / Performance / Compensation / Termination). Carries the
 * retention policy and the default visibility tier so HR doesn't have
 * to repeat that decision per document.
 */
@Model({
  tableName: 'hr_document_categories',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    parentId: { type: 'uuid', reference: { table: 'hr_document_categories', field: 'id', onDelete: 'SET NULL' } },

    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 30 },

    documentKind: {
      type: 'enum',
      enumName: 'hr_doc_category_kind_enum',
      enum: ['personal_id', 'statutory', 'contract', 'compensation', 'performance', 'training', 'medical', 'financial', 'legal', 'asset', 'termination', 'other'],
      default: 'other',
    },

    retentionMonths: { type: 'integer' },
    retentionPolicy: { type: 'text' },
    requiresExpiryTracking: { type: 'boolean', default: false },
    requiresAcknowledgement: { type: 'boolean', default: false },
    requiresEsign: { type: 'boolean', default: false },

    defaultVisibility: {
      type: 'enum',
      enumName: 'hr_doc_category_visibility_enum',
      enum: ['employee_only', 'employee_and_manager', 'hr_only', 'finance_only', 'legal_only', 'all_staff', 'restricted'],
      default: 'hr_only',
    },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentId'] },
    { columns: ['documentKind'] },
  ]
}
