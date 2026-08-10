type FM = Record<string, any>
const MOD = 'membership'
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
      card: { header: f.code ? 'code' : (f.name ? 'name' : (f.membershipNumber ? 'membershipNumber' : 'id')), bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const planFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  productVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  productTemplateId: { type: 'many2one', reference: 'ops_product_templates' },
  subscriptionPlanId: { type: 'many2one', reference: 'commerce_subscription_plans' },
  planKind: { type: 'enum' }, durationKind: { type: 'enum' }, durationDays: { type: 'integer' },
  autoRenew: { type: 'boolean' }, renewalReminderDaysBefore: { type: 'integer' },
  gracePeriodDays: { type: 'integer' }, freezeAllowed: { type: 'boolean' },
  freezeMaxDaysPerYear: { type: 'integer' }, cancelAnytime: { type: 'boolean' },
  isFamilyPlan: { type: 'boolean' }, maxFamilyMembers: { type: 'integer' },
  minAge: { type: 'integer' }, maxAge: { type: 'integer' },
  requiresApproval: { type: 'boolean' }, requiresIdProof: { type: 'boolean' },
  requiresHealthDeclaration: { type: 'boolean' }, requiresContract: { type: 'boolean' },
  joiningFeeAmount: { type: 'decimal' }, cancellationFeeAmount: { type: 'decimal' },
  freezeFeePerMonth: { type: 'decimal' }, currencyCode: { type: 'string' },
  maxCheckInsPerDay: { type: 'integer' }, maxCheckInsPerMonth: { type: 'integer' },
  allowsGuestPasses: { type: 'boolean' }, guestPassesPerMonth: { type: 'integer' },
  isPublishedToPortal: { type: 'boolean' }, publicSlug: { type: 'string' },
  color: { type: 'color' }, sequence: { type: 'integer' },
  activeMembersCount: { type: 'integer', readonly: true },
  activeRevenueMrr: { type: 'decimal', readonly: true },
  churnRatePctLast30d: { type: 'decimal', readonly: true },
  isActive: { type: 'boolean' },
}
const benefitFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  benefitKind: { type: 'enum' }, facilityName: { type: 'string' },
  creditAmount: { type: 'decimal' }, creditUnit: { type: 'string' }, creditResetCadence: { type: 'enum' },
  discountPct: { type: 'decimal' }, discountAmount: { type: 'decimal' },
  iconName: { type: 'string' }, color: { type: 'color' }, sequence: { type: 'integer' },
  isFeatured: { type: 'boolean' }, isActive: { type: 'boolean' },
}
const familyFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, groupKind: { type: 'enum' },
  primaryMembershipId: { type: 'many2one', reference: 'mem_memberships' },
  primaryContactId: { type: 'many2one', reference: 'contacts' },
  billingContactId: { type: 'many2one', reference: 'contacts' },
  maxAllowedMembers: { type: 'integer' },
  currentMembersCount: { type: 'integer', readonly: true },
  notes: { type: 'text' }, isActive: { type: 'boolean' },
}
const memberFields: FM = {
  membershipNumber: { type: 'string' },
  planId: { type: 'many2one', reference: 'mem_plans' },
  contactId: { type: 'many2one', reference: 'contacts' },
  familyGroupId: { type: 'many2one', reference: 'mem_family_groups' },
  isPrimaryMember: { type: 'boolean' },
  subscriptionId: { type: 'many2one', reference: 'commerce_subscriptions' },
  cardNumber: { type: 'string' }, barcode: { type: 'string' },
  fullName: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' },
  locale: { type: 'string' }, birthDate: { type: 'date' },
  emergencyContactName: { type: 'string' }, emergencyContactPhone: { type: 'string' },
  state: { type: 'enum' }, startDate: { type: 'date' }, endDate: { type: 'date' },
  renewalDate: { type: 'date' }, autoRenew: { type: 'boolean' },
  cancelledAt: { type: 'datetime', readonly: true },
  cancellationReason: { type: 'string', readonly: true },
  frozenFromDate: { type: 'date', readonly: true }, frozenUntilDate: { type: 'date', readonly: true },
  frozenDaysUsedThisYear: { type: 'integer', readonly: true },
  freezeReason: { type: 'string', readonly: true },
  healthDeclarationSignedAt: { type: 'datetime', readonly: true },
  contractSignedAt: { type: 'datetime', readonly: true },
  contractEnvelopeId: { type: 'many2one', reference: 'esign_envelopes' },
  checkInsTotal: { type: 'integer', readonly: true },
  checkInsThisMonth: { type: 'integer', readonly: true },
  lastCheckInAt: { type: 'datetime', readonly: true },
  guestPassesUsedThisMonth: { type: 'integer', readonly: true },
  intakeChannel: { type: 'enum' },
  referredByMembershipId: { type: 'many2one', reference: 'mem_memberships' },
  loyaltyMemberId: { type: 'many2one', reference: 'loy_members' },
  salesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
  customerSatisfactionRating: { type: 'integer' }, nps: { type: 'integer' },
  tags: { type: 'tags' },
}
const checkInFields: FM = {
  membershipId: { type: 'many2one', reference: 'mem_memberships' },
  occurredAt: { type: 'datetime' }, leftAt: { type: 'datetime' },
  durationMinutes: { type: 'integer', readonly: true },
  checkInKind: { type: 'enum' }, facilityName: { type: 'string' }, locationName: { type: 'string' },
  accessMethod: { type: 'enum' },
  scannedByEmployeeId: { type: 'many2one', reference: 'hr_employees' },
  scannedByDeviceId: { type: 'string' },
  guestName: { type: 'string' }, isGuestPass: { type: 'boolean' },
  classOrSessionName: { type: 'string' },
  instructorEmployeeId: { type: 'many2one', reference: 'hr_employees' },
  benefitConsumedCode: { type: 'string' }, benefitCreditsConsumed: { type: 'decimal' },
  accepted: { type: 'boolean' }, rejectionReason: { type: 'string' }, notes: { type: 'string' },
}
const paymentFields: FM = {
  membershipId: { type: 'many2one', reference: 'mem_memberships' },
  paymentKind: { type: 'enum' },
  amount: { type: 'decimal' }, currencyCode: { type: 'string' },
  chargedAt: { type: 'datetime' },
  coveredFromDate: { type: 'date' }, coveredToDate: { type: 'date' },
  state: { type: 'enum' }, paymentMethod: { type: 'enum' },
  paymentSessionId: { type: 'many2one', reference: 'acc_payment_sessions' },
  invoiceId: { type: 'many2one', reference: 'acc_invoices' },
  subscriptionCycleId: { type: 'many2one', reference: 'commerce_subscription_cycles' },
  refundOfPaymentId: { type: 'many2one', reference: 'mem_payments' },
  failureReason: { type: 'string', readonly: true },
  receiptUrl: { type: 'string', readonly: true }, notes: { type: 'string' },
}

export const allMembershipViews = [
  ...auto('memplan', 'MemPlan', planFields, 'planKind'),
  ...auto('membenefit', 'MemBenefit', benefitFields, 'benefitKind'),
  ...auto('memfamilygroup', 'MemFamilyGroup', familyFields, 'groupKind'),
  ...auto('memmembership', 'MemMembership', memberFields, 'state'),
  ...auto('memcheckin', 'MemCheckIn', checkInFields, 'checkInKind'),
  ...auto('mempayment', 'MemPayment', paymentFields, 'state'),
]
export { allMembershipViews as allViews }
