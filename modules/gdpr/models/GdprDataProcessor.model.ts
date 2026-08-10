import { BaseModel, Model } from '@buildlish/core'

/**
 * GdprDataProcessor — third party that processes personal data on our
 * behalf (Stripe for payments, Twilio for SMS, Datadog for logs, AWS
 * for hosting). Carries DPA status, sub-processor list, security
 * certifications, and the data categories shared.
 */
@Model({ tableName: 'gdpr_data_processors', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class GdprDataProcessor extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    legalEntityName: { type: 'string', required: true, length: 200 },
    tradingName: { type: 'string', length: 200 },
    websiteUrl: { type: 'string', length: 500 },
    contactName: { type: 'string', length: 200 },
    contactEmail: { type: 'string', length: 300 },
    contactPhone: { type: 'string', length: 50 },
    privacyPolicyUrl: { type: 'string', length: 500 },
    dpaContactEmail: { type: 'string', length: 300 },
    processorRole: {
      type: 'enum', enumName: 'gdpr_data_processor_role_enum',
      enum: ['processor', 'sub_processor', 'joint_controller', 'recipient_separate_controller'],
      required: true, default: 'processor',
    },
    processorCategory: {
      type: 'enum', enumName: 'gdpr_data_processor_category_enum',
      enum: ['cloud_infrastructure', 'payment_processor', 'communications', 'analytics', 'crm', 'marketing_automation', 'customer_support', 'identity_verification', 'logging_monitoring', 'backup', 'sales_tax', 'legal_compliance', 'hr_payroll', 'shipping', 'background_check', 'ai_ml_service', 'other'],
      required: true, default: 'cloud_infrastructure',
    },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    headquartersCountry: { type: 'string', length: 2 },
    storageGeographyCountriesJson: { type: 'jsonb' },
    dpaSignedAt: { type: 'date' },
    dpaExpiresAt: { type: 'date' },
    dpaDocumentUrl: { type: 'string', length: 1000 },
    sccUsed: { type: 'boolean', default: false },
    bcrUsed: { type: 'boolean', default: false },
    adequacyDecisionApplies: { type: 'boolean', default: false },
    certificationsJson: { type: 'jsonb' },
    dataCategoriesSharedJson: { type: 'jsonb' },
    subProcessorIdsJson: { type: 'jsonb' },
    annualSpendUsd: { type: 'decimal', precision: 18, scale: 2 },
    riskLevel: {
      type: 'enum', enumName: 'gdpr_data_processor_risk_level_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    state: {
      type: 'enum', enumName: 'gdpr_data_processor_state_enum',
      enum: ['under_review', 'approved', 'in_active_use', 'sunset_planned', 'terminated', 'rejected_by_review'],
      required: true, default: 'in_active_use',
    },
    lastSecurityReviewAt: { type: 'datetime' },
    nextReviewDueAt: { type: 'date' },
    notes: { type: 'text' },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['processorCategory', 'isActive'] },
    { columns: ['riskLevel', 'state'] },
    { columns: ['nextReviewDueAt'] },
  ]
}
