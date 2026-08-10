import { BaseModel, Model } from '@buildlish/core'

/**
 * ContractorAgency — the staffing agency / EOR / PEO that supplies
 * contractors. Used when we don't engage the contractor directly
 * (Deel, Remote, Papaya, local staffing firm) or when a body-shop
 * bills us a margin over the contractor's rate.
 */
@Model({
  tableName: 'hr_contractor_agencies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A staffing agency or EOR/PEO that supplies contractors.',
    module: 'hrms.contractors',
    nameField: 'name',
    summaryFields: ['code', 'name', 'agencyKind', 'countryCode', 'isActive'],
  },
})
export class ContractorAgency extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 300 },
    agencyKind: {
      type: 'enum',
      enumName: 'hr_contractor_agency_kind_enum',
      enum: ['staffing_agency', 'body_shop', 'eor_provider', 'peo_provider', 'consultancy', 'freelance_marketplace', 'internal_referral', 'direct_engagement', 'other'],
      default: 'staffing_agency',
    },
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },
    taxRegistrationNumber: { type: 'string', length: 200 },
    accountManagerName: { type: 'string', length: 200 },
    accountManagerEmail: { type: 'string', length: 200 },
    accountManagerPhone: { type: 'string', length: 60 },
    invoicingCycleDays: { type: 'integer', default: 30 },
    paymentTermsDays: { type: 'integer', default: 30 },
    marginPercent: { type: 'decimal', precision: 5, scale: 2 },
    contractStartDate: { type: 'date' },
    contractEndDate: { type: 'date' },
    contractReference: { type: 'string', length: 200 },
    msaDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }
  static indexes = [{ columns: ['code'], unique: true }, { columns: ['agencyKind'] }, { columns: ['isActive'] }]
}
