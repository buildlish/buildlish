import { BaseModel, Model } from '@buildlish/core'

/**
 * Leave ledger entry — append-only double-entry log of every accrual,
 * carry-forward, debit, credit, encashment and expiry. The balance for
 * any employee+type+date is computed as a running sum over this
 * ledger; the `hr_leave_allocations` row is the policy intent, this
 * ledger is the *actual* ground truth.
 *
 * Improvement over ERPNext: their `leave_ledger_entry` is similar but
 * we keep `from_date` + `to_date` per row so multi-day debits don't
 * fragment into N rows, AND we add `sourceTable`/`sourceId` so an
 * entry traces back to the originating allocation / request /
 * encashment / overtime accrual without ambiguity.
 */
@Model({
  tableName: 'hr_leave_ledger_entries',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class LeaveLedgerEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    leaveTypeId: { type: 'uuid', required: true, reference: { table: 'hr_leave_types', field: 'id', onDelete: 'CASCADE' } },
    allocationId: { type: 'uuid', reference: { table: 'hr_leave_allocations', field: 'id', onDelete: 'SET NULL' } },
    leavePeriodCode: { type: 'string', length: 60 },

    entryType: {
      type: 'enum',
      enumName: 'hr_leave_ledger_entry_type_enum',
      enum: ['opening_balance', 'allocation', 'carry_forward', 'monthly_accrual', 'quarterly_accrual', 'manual_adjustment', 'leave_taken', 'leave_cancelled', 'compensatory_earned', 'encashment', 'lapse_expiry', 'lapse_separation', 'transfer_in', 'transfer_out', 'correction'],
      required: true,
    },

    direction: {
      type: 'enum',
      enumName: 'hr_leave_ledger_direction_enum',
      enum: ['credit', 'debit'],
      required: true,
    },
    days: { type: 'decimal', precision: 8, scale: 4, required: true },

    fromDate: { type: 'date' },
    toDate: { type: 'date' },
    halfDay: { type: 'boolean', default: false },

    sourceTable: { type: 'string', length: 100 },
    sourceId: { type: 'uuid' },
    leaveRequestId: { type: 'uuid', reference: { table: 'hr_leave_requests', field: 'id', onDelete: 'SET NULL' } },
    encashmentId: { type: 'uuid' },

    runningBalance: { type: 'decimal', precision: 8, scale: 4 },

    reason: { type: 'string', length: 300 },
    note: { type: 'text' },
    initiatedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    isAutoComputed: { type: 'boolean', default: true },

    isReversal: { type: 'boolean', default: false },
    reversesEntryId: { type: 'uuid', reference: { table: 'hr_leave_ledger_entries', field: 'id', onDelete: 'SET NULL' } },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'leaveTypeId', 'fromDate'] },
    { columns: ['allocationId'] },
    { columns: ['leaveRequestId'] },
    { columns: ['entryType'] },
    { columns: ['sourceTable', 'sourceId'] },
  ]
}
