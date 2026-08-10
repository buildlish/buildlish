import { BaseModel, Model } from '@buildlish/core'

/**
 * MemPlan — sellable membership tier ("Gold gym", "Premium club",
 * "Family pass", "Student annual"). The *billing* side is delegated to
 * the standard catalog: `productVariantId` points at an
 * `ops_product_variants` row that carries price/tax/accounting.
 *
 * This model only carries membership-specific entitlements: duration,
 * renewal cadence, freeze rules, family sharing, and the list of
 * benefits unlocked.
 */
@Model({ tableName: 'mem_plans', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class MemPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    productTemplateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'SET NULL' } },
    subscriptionPlanId: { type: 'uuid', reference: { table: 'commerce_subscription_plans', field: 'id', onDelete: 'SET NULL' } },
    planKind: {
      type: 'enum', enumName: 'mem_plan_kind_enum',
      enum: ['gym', 'club', 'association', 'co_working', 'school', 'religious', 'museum', 'library', 'sports_team', 'fan_club', 'professional_body', 'community', 'other'],
      required: true, default: 'club',
    },
    durationKind: {
      type: 'enum', enumName: 'mem_plan_duration_kind_enum',
      enum: ['day_pass', 'week', 'month', 'quarter', 'half_year', 'year', 'lifetime', 'custom'],
      required: true, default: 'year',
    },
    durationDays: { type: 'integer' },
    autoRenew: { type: 'boolean', default: true },
    renewalReminderDaysBefore: { type: 'integer', default: 30 },
    gracePeriodDays: { type: 'integer', default: 7 },
    freezeAllowed: { type: 'boolean', default: true },
    freezeMaxDaysPerYear: { type: 'integer' },
    cancelAnytime: { type: 'boolean', default: true },
    cancellationPolicyText: { type: 'text' },
    isFamilyPlan: { type: 'boolean', default: false },
    maxFamilyMembers: { type: 'integer' },
    minAge: { type: 'integer' },
    maxAge: { type: 'integer' },
    requiresApproval: { type: 'boolean', default: false },
    requiresIdProof: { type: 'boolean', default: false },
    requiresHealthDeclaration: { type: 'boolean', default: false },
    requiresContract: { type: 'boolean', default: false },
    joiningFeeAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    cancellationFeeAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    freezeFeePerMonth: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    benefitIdsJson: { type: 'jsonb' },
    accessRulesJson: { type: 'jsonb' },
    maxCheckInsPerDay: { type: 'integer' },
    maxCheckInsPerMonth: { type: 'integer' },
    allowsGuestPasses: { type: 'boolean', default: false },
    guestPassesPerMonth: { type: 'integer' },
    isPublishedToPortal: { type: 'boolean', default: true },
    publicSlug: { type: 'string', length: 200, unique: true },
    publicPageUrl: { type: 'string', length: 1000 },
    coverImageUrl: { type: 'string', length: 1000 },
    badgeImageUrl: { type: 'string', length: 1000 },
    color: { type: 'color' },
    sequence: { type: 'integer', default: 10 },
    activeMembersCount: { type: 'integer', default: 0 },
    activeRevenueMrr: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    churnRatePctLast30d: { type: 'decimal', precision: 5, scale: 2 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicSlug'], unique: true },
    { columns: ['planKind', 'isActive'] },
    { columns: ['productVariantId'] },
  ]
}
