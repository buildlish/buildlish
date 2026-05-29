import { BaseModel, Model } from '@buildlish/core'

/**
 * Employee change event — append-only audit log of every meaningful
 * mutation to an employee's record. Polymorphic over the cause: a
 * single query answers "tell me everything that ever changed for
 * employee X" instead of unioning N child tables.
 *
 * Improvement over ERPNext: their `employee_property_history` is a
 * child table copy-pasted under promotion, transfer and a few others.
 * Querying "employee X's history" requires unioning each one. Here,
 * everything posts to one ledger keyed by (employeeId, effectiveDate).
 *
 * Never edited or deleted — soft-delete and timestamps are off so the
 * ledger is genuinely immutable.
 */
@Model({
  tableName: 'hr_employee_change_events',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class EmployeeChangeEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    eventType: {
      type: 'enum',
      enumName: 'hr_change_event_type_enum',
      enum: ['hired', 'activated', 'onboarding_started', 'confirmed', 'promotion', 'transfer', 'role_change', 'department_change', 'manager_change', 'grade_change', 'location_change', 'salary_revision', 'contract_change', 'appointment_letter', 'warning_issued', 'pip_started', 'pip_closed', 'grievance', 'on_leave', 'returned_from_leave', 'notice_given', 'terminated', 'retired', 'rehired', 'fnf_settlement', 'data_correction', 'custom'],
      required: true,
    },

    sourceTable: { type: 'string', length: 100 },
    sourceId: { type: 'uuid' },
    effectiveDate: { type: 'date', required: true },

    fieldName: { type: 'string', length: 100 },
    previousValue: { type: 'text' },
    newValue: { type: 'text' },
    changes: { type: 'jsonb' },
    summary: { type: 'string', length: 500 },

    initiatedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    approvedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    reason: { type: 'text' },

    isReversal: { type: 'boolean', default: false },
    reversesEventId: { type: 'uuid', reference: { table: 'hr_employee_change_events', field: 'id', onDelete: 'SET NULL' } },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'effectiveDate'] },
    { columns: ['eventType'] },
    { columns: ['sourceTable', 'sourceId'] },
    { columns: ['effectiveDate'] },
  ]
}
