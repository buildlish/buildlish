import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * MemMembership — one contact's active membership on one plan. Holds
 * the card number, the start/end window, the current state (active /
 * frozen / expired / cancelled), check-in counters, and the optional
 * link to a family group + a subscription for recurring billing.
 */
@Model({ tableName: 'mem_memberships', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class MemMembership extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    membershipNumber: { type: 'string', required: true, length: 60, unique: true },
    planId: { type: 'uuid', required: true, reference: { table: 'mem_plans', field: 'id', onDelete: 'RESTRICT' } },
    contactId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },
    familyGroupId: { type: 'uuid', reference: { table: 'mem_family_groups', field: 'id', onDelete: 'SET NULL' } },
    isPrimaryMember: { type: 'boolean', default: false },
    subscriptionId: { type: 'uuid', reference: { table: 'commerce_subscriptions', field: 'id', onDelete: 'SET NULL' } },
    cardNumber: { type: 'string', length: 60, unique: true },
    barcode: { type: 'string', length: 200 },
    qrCodeUrl: { type: 'string', length: 1000 },
    rfidTag: { type: 'string', length: 100 },
    photoUrl: { type: 'string', length: 1000 },
    fullName: { type: 'string', length: 200 },
    email: { type: 'string', length: 300 },
    phone: { type: 'string', length: 50 },
    locale: { type: 'string', length: 10 },
    birthDate: { type: 'date' },
    emergencyContactName: { type: 'string', length: 200 },
    emergencyContactPhone: { type: 'string', length: 50 },
    state: {
      type: 'enum', enumName: 'mem_membership_state_enum',
      enum: ['pending_payment', 'pending_approval', 'pending_id_verification', 'active', 'frozen', 'expired_in_grace', 'expired', 'past_due', 'cancelled_by_member', 'cancelled_by_provider', 'banned', 'transferred', 'deceased'],
      required: true, default: 'active',
    },
    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },
    renewalDate: { type: 'date' },
    autoRenew: { type: 'boolean', default: true },
    cancelledAt: { type: 'datetime' },
    cancellationReason: { type: 'string', length: 500 },
    frozenFromDate: { type: 'date' },
    frozenUntilDate: { type: 'date' },
    frozenDaysUsedThisYear: { type: 'integer', default: 0 },
    freezeReason: { type: 'string', length: 300 },
    healthConditionsNotes: { type: 'text' },
    healthDeclarationSignedAt: { type: 'datetime' },
    contractSignedAt: { type: 'datetime' },
    contractEnvelopeId: { type: 'uuid', reference: { table: 'esign_envelopes', field: 'id', onDelete: 'SET NULL' } },
    idProofUrl: { type: 'string', length: 1000 },
    checkInsTotal: { type: 'integer', default: 0 },
    checkInsThisMonth: { type: 'integer', default: 0 },
    lastCheckInAt: { type: 'datetime' },
    guestPassesUsedThisMonth: { type: 'integer', default: 0 },
    benefitCreditsRemainingJson: { type: 'jsonb' },
    intakeChannel: {
      type: 'enum', enumName: 'mem_membership_intake_channel_enum',
      enum: ['online_signup', 'walk_in', 'phone', 'referral', 'corporate_program', 'transfer_in', 'admin_panel'],
      default: 'online_signup',
    },
    referredByMembershipId: { type: 'uuid', reference: { table: 'mem_memberships', field: 'id', onDelete: 'SET NULL' } },
    loyaltyMemberId: { type: 'uuid', reference: { table: 'loy_members', field: 'id', onDelete: 'SET NULL' } },
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    customerSatisfactionRating: { type: 'integer' },
    nps: { type: 'integer' },
    tags: { type: 'tags' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['membershipNumber'], unique: true },
    { columns: ['cardNumber'], unique: true },
    { columns: ['planId', 'state'] },
    { columns: ['contactId'] },
    { columns: ['familyGroupId'] },
    { columns: ['endDate', 'state'] },
    { columns: ['renewalDate'] },
    { columns: ['email'] },
    { columns: ['phone'] },
  ]

  static async actionFreeze(ids: string[], untilDate?: string, reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'frozen', frozenFromDate: now.toISOString().slice(0, 10), frozenUntilDate: untilDate, freezeReason: reason })
      eventBus.emit('membership:frozen', { id, untilDate, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} membership(s) frozen`, type: 'warning' as const }
  }

  static async actionUnfreeze(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'active', frozenFromDate: null, frozenUntilDate: null })
      eventBus.emit('membership:unfrozen', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} membership(s) unfrozen`, type: 'success' as const }
  }

  static async actionCancel(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled_by_provider', cancelledAt: now, cancellationReason: reason })
      eventBus.emit('membership:cancelled', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} membership(s) cancelled`, type: 'warning' as const }
  }
}
