import { BaseModel, Model } from '@buildlish/core'

/**
 * GdprDataMapEntry — Record of Processing Activity (ROPA / Article 30
 * GDPR / KSA PDPL §31). One row per data flow: "We collect customer
 * email at signup, store in `users` and `contacts`, share with Stripe
 * for billing, retain for 7 years post-account-deletion." Lets a DSAR
 * fulfilment trace every place a person's data lives.
 */
@Model({ tableName: 'gdpr_data_map_entries', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class GdprDataMapEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    dataCategory: {
      type: 'enum', enumName: 'gdpr_data_map_category_enum',
      enum: ['identity', 'contact_details', 'demographic', 'financial', 'transactional', 'behavioural', 'location', 'communications', 'biometric', 'health', 'genetic', 'criminal', 'ethnicity', 'religious', 'political', 'sexual', 'trade_union', 'children_under_age', 'employment', 'education', 'technical', 'inferred_profile', 'other'],
      required: true, default: 'identity',
    },
    isSpecialCategory: { type: 'boolean', default: false },
    storageSystem: {
      type: 'enum', enumName: 'gdpr_data_map_storage_system_enum',
      enum: ['internal_postgres', 'analytics_warehouse', 'object_storage', 'log_archive', 'backup', 'cdn_edge', 'crm_third_party', 'erp_third_party', 'payment_processor', 'support_tool', 'marketing_tool', 'communication_tool', 'cloud_drive', 'on_premise', 'paper_file', 'mobile_device', 'employee_laptop', 'other'],
      required: true, default: 'internal_postgres',
    },
    storageLocationDetail: { type: 'string', length: 500 },
    storageGeographyCountry: { type: 'string', length: 2 },
    sourceTables: { type: 'jsonb' },
    relevantFieldNames: { type: 'jsonb' },
    collectedFrom: { type: 'string', length: 200 },
    collectedHow: { type: 'string', length: 300 },
    purposeOfProcessing: { type: 'text' },
    lawfulBasis: {
      type: 'enum', enumName: 'gdpr_data_map_lawful_basis_enum',
      enum: ['consent', 'contract_necessity', 'legal_obligation', 'vital_interests', 'public_task', 'legitimate_interests', 'explicit_consent_special_category', 'employment_law', 'research_archiving', 'public_health'],
      required: true, default: 'contract_necessity',
    },
    lawfulBasisJustification: { type: 'text' },
    retentionRuleId: { type: 'uuid', reference: { table: 'gdpr_retention_rules', field: 'id', onDelete: 'SET NULL' } },
    sharedWithProcessorIdsJson: { type: 'jsonb' },
    crossBorderTransferKind: {
      type: 'enum', enumName: 'gdpr_data_map_cross_border_transfer_kind_enum',
      enum: ['none', 'within_eu_eea', 'adequacy_decision', 'standard_contractual_clauses', 'binding_corporate_rules', 'explicit_consent_derogation', 'public_interest_derogation', 'other'],
      default: 'none',
    },
    pseudonymisedAtRest: { type: 'boolean', default: false },
    encryptedAtRest: { type: 'boolean', default: true },
    encryptedInTransit: { type: 'boolean', default: true },
    accessControlsDescription: { type: 'text' },
    estimatedRecordVolume: { type: 'integer' },
    dataOwnerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    departmentOwnerName: { type: 'string', length: 200 },
    riskLevel: {
      type: 'enum', enumName: 'gdpr_data_map_risk_level_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    lastReviewedAt: { type: 'datetime' },
    nextReviewDueAt: { type: 'date' },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['dataCategory', 'isActive'] },
    { columns: ['storageSystem'] },
    { columns: ['riskLevel'] },
    { columns: ['nextReviewDueAt'] },
  ]
}
