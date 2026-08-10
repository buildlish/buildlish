import { BaseModel, Model } from '@buildlish/core'

/**
 * FsmServiceContract — recurring service agreement (annual maintenance
 * plan, SLA contract). Triggers preventive work orders on schedule.
 */
@Model({ tableName: 'fsm_service_contracts', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class FsmServiceContract extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    contractKind: {
      type: 'enum', enumName: 'fsm_service_contract_kind_enum',
      enum: ['preventive_maintenance', 'break_fix', 'inspection_only', 'sla_response', 'warranty_extension', 'full_coverage', 'custom'],
      required: true, default: 'preventive_maintenance',
    },
    customerContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    assetIds: { type: 'jsonb' },
    siteAddressLine1: { type: 'string', length: 200 },
    siteCity: { type: 'string', length: 100 },
    siteCountryCode: { type: 'string', length: 2 },
    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },
    autoRenew: { type: 'boolean', default: false },
    renewalTermMonths: { type: 'integer' },
    visitCadence: {
      type: 'enum', enumName: 'fsm_service_contract_cadence_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'on_demand', 'event_driven'],
      default: 'quarterly',
    },
    nextVisitDueDate: { type: 'date' },
    includedVisitsPerYear: { type: 'integer' },
    visitsUsedThisYear: { type: 'integer', default: 0 },
    slaResponseHours: { type: 'integer' },
    slaResolutionHours: { type: 'integer' },
    currencyCode: { type: 'string', length: 3 },
    contractValue: { type: 'decimal', precision: 24, scale: 6 },
    invoiceCadence: {
      type: 'enum', enumName: 'fsm_service_contract_invoice_cadence_enum',
      enum: ['upfront_annual', 'monthly', 'quarterly', 'per_visit'],
      default: 'upfront_annual',
    },
    state: {
      type: 'enum', enumName: 'fsm_service_contract_state_enum',
      enum: ['draft', 'pending_signature', 'active', 'paused', 'expired', 'cancelled'],
      default: 'draft', required: true,
    },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['customerContactId', 'state'] },
    { columns: ['state', 'endDate'] },
    { columns: ['nextVisitDueDate'] },
  ]
}
