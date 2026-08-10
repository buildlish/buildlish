import { BaseModel, Model } from '@buildlish/core'

/**
 * MemBenefit — perk or entitlement granted by a plan. Pool table:
 * each plan references a list of benefit IDs via its `benefitIdsJson`.
 * Examples: "Unlimited pool access", "10% F&B discount", "Free guest
 * pass per month", "Quarterly massage credit", "Priority booking".
 */
@Model({ tableName: 'mem_benefits', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class MemBenefit extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    benefitKind: {
      type: 'enum', enumName: 'mem_benefit_kind_enum',
      enum: ['facility_access', 'class_credit', 'service_credit', 'product_credit', 'discount_pct', 'discount_amount', 'free_item', 'guest_pass', 'priority_booking', 'event_access', 'lounge_access', 'parking', 'merch', 'partner_perk', 'cashback', 'shipping_credit', 'storage_locker'],
      required: true, default: 'facility_access',
    },
    facilityName: { type: 'string', length: 200 },
    creditAmount: { type: 'decimal', precision: 18, scale: 4 },
    creditUnit: { type: 'string', length: 30 },
    creditResetCadence: {
      type: 'enum', enumName: 'mem_benefit_credit_reset_cadence_enum',
      enum: ['none', 'daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'membership_term'],
      default: 'monthly',
    },
    discountPct: { type: 'decimal', precision: 5, scale: 2 },
    discountAmount: { type: 'decimal', precision: 18, scale: 4 },
    discountAppliesToProductIdsJson: { type: 'jsonb' },
    iconName: { type: 'string', length: 80 },
    imageUrl: { type: 'string', length: 1000 },
    color: { type: 'color' },
    sequence: { type: 'integer', default: 10 },
    isFeatured: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['benefitKind', 'isActive'] },
  ]
}
