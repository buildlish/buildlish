import { BaseModel, Model } from '@buildlish/core'

/**
 * ColPromiseToPay — a customer commitment to pay by a specific date,
 * captured during collection contact. Tracked separately from formal
 * payment plans so a missed PTP can auto-escalate the case.
 */
@Model({ tableName: 'col_promises_to_pay', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class ColPromiseToPay extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    caseId: { type: 'uuid', required: true, reference: { table: 'col_cases', field: 'id', onDelete: 'CASCADE' } },
    promiseDate: { type: 'date', required: true },
    promisedAmount: { type: 'decimal', required: true, precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    obtainedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    obtainedThroughActionId: { type: 'uuid', reference: { table: 'col_actions', field: 'id', onDelete: 'SET NULL' } },
    customerContactName: { type: 'string', length: 200 },
    customerContactPhone: { type: 'string', length: 50 },
    customerCommitmentLevel: {
      type: 'enum', enumName: 'col_ptp_commitment_level_enum',
      enum: ['firm', 'tentative', 'best_effort', 'pending_approval'],
      default: 'firm',
    },
    state: {
      type: 'enum', enumName: 'col_ptp_state_enum',
      enum: ['active', 'kept_in_full', 'kept_partial', 'broken', 'cancelled_by_customer', 'cancelled_by_us', 'superseded'],
      required: true, default: 'active',
    },
    paidAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    keptAt: { type: 'datetime' },
    brokenAt: { type: 'datetime' },
    brokenReason: { type: 'string', length: 500 },
    paymentMethod: { type: 'string', length: 100 },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['caseId', 'state'] },
    { columns: ['promiseDate', 'state'] },
  ]
}
