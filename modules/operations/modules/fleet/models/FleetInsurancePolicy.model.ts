import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Fleet Insurance Policy — auto / comprehensive / third-party policies
 * covering one or many vehicles.
 *
 * Renewal management is the main UX driver: the policies-by-expiry
 * view shows what's due in the next 30/60/90 days, and the renewal
 * cron emits a notification when a policy crosses a threshold.
 *
 * Named `FleetInsurancePolicy` (not just InsurancePolicy) because
 * accounting-assets and assets both ship their own insurance models —
 * the prefix keeps the namespace clean even though they live in
 * separate modules today.
 */
@Model({
  tableName: 'ops_fleet_insurance_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FleetInsurancePolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    policyNumber: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },

    // Insurer
    insurerName: { type: 'string', required: true, length: 200 },
    insurerPartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    brokerName: { type: 'string', length: 200 },
    brokerPartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    insurerContactPhone: { type: 'string', length: 50 },
    insurerContactEmail: { type: 'string', length: 200 },
    claimHotline: { type: 'string', length: 50 },

    // Coverage
    coverageType: {
      type: 'enum',
      enumName: 'ops_fleet_insurance_coverage_type_enum',
      enum: ['third_party', 'comprehensive', 'collision', 'cargo', 'goods_in_transit', 'umbrella', 'fleet_package', 'other'],
      default: 'comprehensive',
    },
    coverageDescription: { type: 'text' },

    // Scope — single vehicle, list, or fleet-wide
    vehicleId: { type: 'uuid', reference: { table: 'ops_vehicles', field: 'id', onDelete: 'SET NULL' } },
    vehicleIds: { type: 'jsonb' },                                           // [vehicleId, ...] for multi-vehicle policies
    coversWholeFleet: { type: 'boolean', default: false },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Validity
    startDate: { type: 'date', required: true },
    endDate: { type: 'date', required: true },
    autoRenew: { type: 'boolean', default: false },

    // Financials
    premiumAmount: { type: 'decimal', precision: 18, scale: 4, required: true },
    premiumCurrencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    paymentFrequency: {
      type: 'enum',
      enumName: 'ops_fleet_insurance_payment_freq_enum',
      enum: ['annual', 'semi_annual', 'quarterly', 'monthly', 'one_time'],
      default: 'annual',
    },
    deductibleAmount: { type: 'decimal', precision: 18, scale: 4 },
    coverageLimit: { type: 'decimal', precision: 18, scale: 4 },

    // Aggregates (refreshed by claim hooks)
    claimCount: { type: 'integer', default: 0 },
    totalClaimsPaid: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_fleet_insurance_state_enum',
      enum: ['draft', 'pending_payment', 'active', 'expiring', 'expired', 'cancelled', 'lapsed', 'renewed'],
      default: 'draft',
      required: true,
    },
    activatedAt: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },
    cancellationReason: { type: 'string', length: 500 },

    // Renewal link (when this policy was renewed into a new one)
    renewedFromPolicyId: { type: 'uuid', reference: { table: 'ops_fleet_insurance_policies', field: 'id', onDelete: 'SET NULL' } },
    renewedToPolicyId: { type: 'uuid', reference: { table: 'ops_fleet_insurance_policies', field: 'id', onDelete: 'SET NULL' } },

    // Documents
    policyDocumentUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['policyNumber'], unique: true },
    { columns: ['vehicleId'] },
    { columns: ['state'] },
    { columns: ['endDate'] },
    { columns: ['insurerPartnerId'] },
  ]

  static async actionActivate(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state === 'active') continue
      await (this as any).update(id, { state: 'active', activatedAt: now })
      eventBus.emit('fleet_insurance:activated', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} policy(ies) activated`, type: 'success' as const }
  }

  static async actionMarkExpiring(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state !== 'active') continue
      await (this as any).update(id, { state: 'expiring' })
      eventBus.emit('fleet_insurance:expiring', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} policy(ies) marked expiring`, type: 'warning' as const }
  }

  static async actionCancel(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled', cancelledAt: now })
      eventBus.emit('fleet_insurance:cancelled', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} policy(ies) cancelled`, type: 'warning' as const }
  }
}
