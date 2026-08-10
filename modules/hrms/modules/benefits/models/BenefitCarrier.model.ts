import { BaseModel, Model } from '@buildlish/core'

/**
 * BenefitCarrier — the insurance / wellness / financial provider
 * that underwrites a set of BenefitPlans. Global by design: covers
 * US HMOs (Anthem, Cigna, Aetna, Kaiser), UK BUPA, EU AXA/Allianz,
 * MENA Bupa Arabia + Tawuniya, IN Star Health, wellness partners
 * (ClassPass, Headspace), commuter (WageWorks), and EAP providers.
 */
@Model({
  tableName: 'hr_benefit_carriers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A benefits provider (insurance carrier, wellness partner, EAP, commuter, etc.). Referenced by BenefitPlan.',
    module: 'hrms.benefits',
    nameField: 'name',
    summaryFields: ['code', 'name', 'kind', 'countryCode', 'isActive'],
  },
})
export class BenefitCarrier extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    localName: { type: 'string', length: 300 },
    kind: {
      type: 'enum',
      enumName: 'hr_benefit_carrier_kind_enum',
      enum: ['health_insurance', 'dental_insurance', 'vision_insurance', 'life_insurance', 'disability_short_term', 'disability_long_term', 'accident_insurance', 'critical_illness', 'travel_insurance', 'pension_provident', 'retirement_401k', 'stock_esop', 'wellness', 'mental_health_eap', 'gym_fitness', 'meal_voucher', 'commuter_transit', 'childcare', 'tuition', 'legal_assistance', 'pet_insurance', 'financial_wellness', 'other'],
      required: true,
    },
    countryCode: { type: 'string', length: 5 },
    website: { type: 'string', length: 500 },
    supportPhone: { type: 'string', length: 60 },
    supportEmail: { type: 'string', length: 200 },
    claimsPortalUrl: { type: 'string', length: 500 },
    accountManagerName: { type: 'string', length: 200 },
    accountManagerEmail: { type: 'string', length: 200 },
    accountManagerPhone: { type: 'string', length: 60 },
    contractStartDate: { type: 'date' },
    contractEndDate: { type: 'date' },
    contractReference: { type: 'string', length: 200 },
    logoUrl: { type: 'string', length: 500 },
    color: { type: 'string', length: 20 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['kind'] },
    { columns: ['countryCode'] },
    { columns: ['isActive'] },
  ]
}
