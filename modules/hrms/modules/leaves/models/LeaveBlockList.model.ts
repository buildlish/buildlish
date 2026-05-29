import { BaseModel, Model } from '@buildlish/core'

/**
 * Leave block list — company-wide blackout periods (year-end close,
 * peak retail season). Dates and scope live inside the same record as
 * `blockedDates` jsonb + `appliesToDepartmentIds` jsonb (vs ERPNext's
 * two separate child doctypes). One read fetches the whole policy.
 */
@Model({
  tableName: 'hr_leave_block_lists',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeaveBlockList extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    reason: { type: 'text' },

    blockReasonKind: {
      type: 'enum',
      enumName: 'hr_leave_block_reason_enum',
      enum: ['year_end_close', 'peak_season', 'audit_window', 'product_launch', 'compliance', 'project_critical_path', 'public_holiday_bridge', 'training_event', 'other'],
      default: 'other',
    },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },
    appliesToDepartmentIds: { type: 'jsonb' },
    appliesToLeaveTypeIds: { type: 'jsonb' },
    appliesToEmployeeIds: { type: 'jsonb' },
    exemptEmployeeIds: { type: 'jsonb' },

    blockedDates: { type: 'jsonb' },
    fromDate: { type: 'date' },
    toDate: { type: 'date' },

    allowEmergencyLeave: { type: 'boolean', default: true },
    allowHrOverride: { type: 'boolean', default: true },
    overrideRoleCode: { type: 'string', length: 100 },
    requireDirectorApproval: { type: 'boolean', default: true },

    isActive: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['companyId'] },
    { columns: ['fromDate', 'toDate'] },
    { columns: ['isActive'] },
  ]
}
