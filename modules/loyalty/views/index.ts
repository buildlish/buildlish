type FM = Record<string, any>
const MOD = 'loyalty'
const auto = (id: string, model: string, f: FM, k?: string) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: MOD, is_default: true,
      definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, fields: f } },
    { id: `${id}.form`, name: id, model, type: 'form', module: MOD, is_default: true,
      definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: f,
        layout: { tabs: [{ name: 'details', groups: [{ columns: 2, fields: Object.keys(f) }] }] } } },
  ]
  if (k) out.push({ id: `${id}.kanban`, name: id, model, type: 'kanban', module: MOD, is_default: false,
    definition: { id: `${id}.kanban`, name: id, type: 'kanban', model, groupBy: k, limit: 30, fields: f,
      card: { header: f.code ? 'code' : (f.name ? 'name' : (f.memberNumber ? 'memberNumber' : 'id')), bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const programFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  programKind: { type: 'enum' }, state: { type: 'enum' },
  salesChannelId: { type: 'many2one', reference: 'commerce_sales_channels' },
  pointsName: { type: 'string' }, pointsSymbol: { type: 'string' },
  pointsPerCurrencyUnit: { type: 'decimal' }, pointsValueInCurrency: { type: 'decimal' },
  currencyCode: { type: 'string' }, cashbackPct: { type: 'decimal' },
  pointsExpiryMonths: { type: 'integer' }, enrollmentMode: { type: 'enum' },
  welcomeBonusPoints: { type: 'integer' }, birthdayBonusPoints: { type: 'integer' },
  referralBonusPoints: { type: 'integer' }, refereeBonusPoints: { type: 'integer' },
  publicLandingSlug: { type: 'string' }, publicLandingUrl: { type: 'string', readonly: true },
  membersCount: { type: 'integer', readonly: true },
  pointsIssuedTotal: { type: 'decimal', readonly: true },
  pointsRedeemedTotal: { type: 'decimal', readonly: true },
  pointsOutstandingTotal: { type: 'decimal', readonly: true },
  liabilityAccountId: { type: 'many2one', reference: 'acc_accounts' },
  startsAt: { type: 'datetime' }, endsAt: { type: 'datetime' }, isActive: { type: 'boolean' },
}
const tierFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  programId: { type: 'many2one', reference: 'loy_programs' },
  rank: { type: 'integer' }, qualificationKind: { type: 'enum' },
  qualificationThreshold: { type: 'decimal' }, qualificationPeriodMonths: { type: 'integer' },
  pointsMultiplier: { type: 'decimal' }, cashbackPct: { type: 'decimal' },
  freeShipping: { type: 'boolean' }, expeditedSupport: { type: 'boolean' },
  color: { type: 'color' }, iconName: { type: 'string' }, isHidden: { type: 'boolean' }, isDefault: { type: 'boolean' },
}
const memberFields: FM = {
  memberNumber: { type: 'string' }, programId: { type: 'many2one', reference: 'loy_programs' },
  contactId: { type: 'many2one', reference: 'contacts' },
  fullName: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' },
  enrolledAt: { type: 'datetime', readonly: true }, enrollmentChannel: { type: 'enum' },
  state: { type: 'enum' },
  pointsBalance: { type: 'decimal', readonly: true },
  pointsLifetimeEarned: { type: 'decimal', readonly: true },
  pointsLifetimeRedeemed: { type: 'decimal', readonly: true },
  pointsExpiringIn30dAmount: { type: 'decimal', readonly: true },
  pointsNextExpiryAt: { type: 'datetime', readonly: true },
  spendLifetime: { type: 'decimal', readonly: true },
  ordersCountLifetime: { type: 'integer', readonly: true },
  currencyCode: { type: 'string' },
  currentTierId: { type: 'many2one', reference: 'loy_tiers' },
  nextTierId: { type: 'many2one', reference: 'loy_tiers' },
  tierProgressPct: { type: 'decimal', readonly: true },
  tierAchievedAt: { type: 'datetime', readonly: true },
  referredByMemberId: { type: 'many2one', reference: 'loy_members' },
  referralCode: { type: 'string' }, referralsCount: { type: 'integer', readonly: true },
  birthDate: { type: 'date' }, consentMarketing: { type: 'boolean' }, tags: { type: 'tags' },
}
const earnFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  programId: { type: 'many2one', reference: 'loy_programs' },
  actionKind: { type: 'enum' },
  pointsAwarded: { type: 'decimal' }, pointsPerCurrencyUnit: { type: 'decimal' }, multiplier: { type: 'decimal' },
  minOrderAmount: { type: 'decimal' }, maxPointsPerEvent: { type: 'decimal' },
  customEventName: { type: 'string' },
  startsAt: { type: 'datetime' }, endsAt: { type: 'datetime' },
  maxRedemptionsPerMember: { type: 'integer' }, maxRedemptionsTotal: { type: 'integer' },
  timesTriggered: { type: 'integer', readonly: true }, priority: { type: 'integer' }, isActive: { type: 'boolean' },
}
const txnFields: FM = {
  programId: { type: 'many2one', reference: 'loy_programs' },
  memberId: { type: 'many2one', reference: 'loy_members' },
  transactionKind: { type: 'enum' }, points: { type: 'decimal' },
  balanceAfter: { type: 'decimal', readonly: true },
  occurredAt: { type: 'datetime' }, expiresAt: { type: 'datetime' },
  earnRuleId: { type: 'many2one', reference: 'loy_earn_rules' },
  rewardId: { type: 'many2one', reference: 'loy_rewards' },
  sourceOrderId: { type: 'many2one', reference: 'commerce_orders' },
  sourceAmount: { type: 'decimal' }, currencyCode: { type: 'string' },
  reasonCode: { type: 'enum' }, description: { type: 'string' },
  issuedByUserId: { type: 'many2one', reference: 'users' }, isReversed: { type: 'boolean' },
}
const rewardFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  programId: { type: 'many2one', reference: 'loy_programs' },
  rewardKind: { type: 'enum' }, pointsCost: { type: 'decimal' },
  cashTopUpAmount: { type: 'decimal' }, currencyCode: { type: 'string' },
  discountValue: { type: 'decimal' }, discountAppliesTo: { type: 'enum' },
  productId: { type: 'many2one', reference: 'products' },
  quantityAvailable: { type: 'integer' }, quantityRedeemed: { type: 'integer', readonly: true },
  maxPerMember: { type: 'integer' }, voucherExpiryDays: { type: 'integer' },
  startsAt: { type: 'datetime' }, endsAt: { type: 'datetime' },
  sequence: { type: 'integer' }, isFeatured: { type: 'boolean' }, isHidden: { type: 'boolean' }, isActive: { type: 'boolean' },
}
const redempFields: FM = {
  code: { type: 'string' }, programId: { type: 'many2one', reference: 'loy_programs' },
  memberId: { type: 'many2one', reference: 'loy_members' },
  rewardId: { type: 'many2one', reference: 'loy_rewards' },
  pointsSpent: { type: 'decimal' }, cashTopUpPaid: { type: 'decimal' }, currencyCode: { type: 'string' },
  voucherCode: { type: 'string' }, voucherExpiresAt: { type: 'datetime' },
  state: { type: 'enum' },
  fulfilledAt: { type: 'datetime', readonly: true }, usedAt: { type: 'datetime', readonly: true },
  cancelledAt: { type: 'datetime', readonly: true }, cancellationReason: { type: 'string' },
  appliedToOrderId: { type: 'many2one', reference: 'commerce_orders' },
  shippingTrackingNumber: { type: 'string' }, shippingCarrier: { type: 'string' },
  requestedAt: { type: 'datetime', readonly: true }, notes: { type: 'string' },
}
const referralFields: FM = {
  programId: { type: 'many2one', reference: 'loy_programs' },
  referrerMemberId: { type: 'many2one', reference: 'loy_members' },
  refereeMemberId: { type: 'many2one', reference: 'loy_members' },
  refereeEmail: { type: 'string' }, refereeName: { type: 'string' }, refereePhone: { type: 'string' },
  referralCode: { type: 'string' }, shareChannel: { type: 'enum' }, state: { type: 'enum' },
  sharedAt: { type: 'datetime', readonly: true }, clickedAt: { type: 'datetime', readonly: true },
  signedUpAt: { type: 'datetime', readonly: true }, qualifiedAt: { type: 'datetime', readonly: true },
  rewardedAt: { type: 'datetime', readonly: true }, expiresAt: { type: 'datetime' },
  referrerPointsAwarded: { type: 'decimal', readonly: true },
  refereePointsAwarded: { type: 'decimal', readonly: true },
  qualifyingOrderId: { type: 'many2one', reference: 'commerce_orders' },
  qualifyingOrderAmount: { type: 'decimal' }, currencyCode: { type: 'string' },
  fraudFlag: { type: 'boolean', readonly: true }, fraudReason: { type: 'string', readonly: true },
}

export const allLoyaltyViews = [
  ...auto('loyprogram', 'LoyProgram', programFields, 'state'),
  ...auto('loytier', 'LoyTier', tierFields),
  ...auto('loymember', 'LoyMember', memberFields, 'state'),
  ...auto('loyearnrule', 'LoyEarnRule', earnFields, 'actionKind'),
  ...auto('loytransaction', 'LoyTransaction', txnFields, 'transactionKind'),
  ...auto('loyreward', 'LoyReward', rewardFields, 'rewardKind'),
  ...auto('loyredemption', 'LoyRedemption', redempFields, 'state'),
  ...auto('loyreferral', 'LoyReferral', referralFields, 'state'),
]
export { allLoyaltyViews as allViews }
