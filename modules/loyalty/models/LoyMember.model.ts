import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * LoyMember — one contact enrolled in one program. Carries the live
 * balance, lifetime/annual stats, current tier, and the membership
 * card identifier.
 */
@Model({ tableName: 'loy_members', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LoyMember extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    programId: { type: 'uuid', required: true, reference: { table: 'loy_programs', field: 'id', onDelete: 'CASCADE' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },
    memberNumber: { type: 'string', required: true, length: 60, unique: true },
    barcode: { type: 'string', length: 200 },
    cardSerialNumber: { type: 'string', length: 200 },
    fullName: { type: 'string', length: 200 },
    email: { type: 'string', length: 300 },
    phone: { type: 'string', length: 50 },
    locale: { type: 'string', length: 10 },
    enrolledAt: { type: 'datetime', required: true, default: 'NOW()' },
    enrollmentChannel: {
      type: 'enum', enumName: 'loy_member_enrollment_channel_enum',
      enum: ['storefront', 'pos', 'mobile_app', 'admin', 'api', 'referral', 'email_signup', 'in_store_signup'],
      default: 'storefront',
    },
    state: {
      type: 'enum', enumName: 'loy_member_state_enum',
      enum: ['pending_verification', 'active', 'suspended', 'frozen_for_review', 'opted_out', 'terminated', 'merged'],
      required: true, default: 'active',
    },
    emailVerifiedAt: { type: 'datetime' },
    mobileVerifiedAt: { type: 'datetime' },
    pointsBalance: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    pointsLifetimeEarned: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    pointsLifetimeRedeemed: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    pointsExpiringIn30dAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    pointsNextExpiryAt: { type: 'datetime' },
    spendLifetime: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    spendCurrentPeriod: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    ordersCountLifetime: { type: 'integer', default: 0 },
    currencyCode: { type: 'string', length: 3 },
    currentTierId: { type: 'uuid', reference: { table: 'loy_tiers', field: 'id', onDelete: 'SET NULL' } },
    nextTierId: { type: 'uuid', reference: { table: 'loy_tiers', field: 'id', onDelete: 'SET NULL' } },
    tierProgressPct: { type: 'decimal', precision: 5, scale: 2 },
    tierAchievedAt: { type: 'datetime' },
    tierExpiresAt: { type: 'datetime' },
    referredByMemberId: { type: 'uuid', reference: { table: 'loy_members', field: 'id', onDelete: 'SET NULL' } },
    referralCode: { type: 'string', length: 60, unique: true },
    referralsCount: { type: 'integer', default: 0 },
    birthDate: { type: 'date' },
    lastEarnAt: { type: 'datetime' },
    lastRedeemAt: { type: 'datetime' },
    consentMarketing: { type: 'boolean', default: false },
    consentTimestamp: { type: 'datetime' },
    tags: { type: 'tags' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['memberNumber'], unique: true },
    { columns: ['referralCode'], unique: true },
    { columns: ['programId', 'state'] },
    { columns: ['contactId', 'programId'] },
    { columns: ['email'] },
    { columns: ['phone'] },
    { columns: ['currentTierId'] },
  ]

  static async actionSuspend(ids: string[], reason?: string) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'suspended' })
      eventBus.emit('loyalty:member_suspended', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} member(s) suspended`, type: 'warning' as const }
  }
}
