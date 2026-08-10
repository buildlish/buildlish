import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * AssetAssignment — one issuance of an Asset to an Employee for a
 * period. The assignment carries acknowledgement, condition-on-issue,
 * condition-on-return, and the return SLA. Digital assets create
 * assignments too — issuing an SSO seat is functionally the same as
 * issuing a laptop.
 */
@Model({
  tableName: 'hr_asset_assignments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'One issuance of an asset to an employee: acknowledgement, condition tracking, return SLA.',
    module: 'hrms.assets',
    nameField: 'code',
    summaryFields: ['code', 'assetId', 'employeeId', 'issuedAt', 'returnDueAt', 'state'],
  },
})
export class AssetAssignment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    assetId: { type: 'uuid', required: true, reference: { table: 'hr_assets', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    assignmentReason: {
      type: 'enum',
      enumName: 'hr_asset_assignment_reason_enum',
      enum: ['onboarding', 'refresh', 'role_change', 'promotion', 'transfer', 'replacement', 'return_from_leave', 'temporary_loan', 'travel', 'wfh_kit', 'other'],
      default: 'onboarding',
    },

    issuedAt: { type: 'datetime' },
    issuedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    conditionOnIssue: {
      type: 'enum',
      enumName: 'hr_asset_condition_issue_enum',
      enum: ['new', 'refurbished', 'good', 'used_ok', 'used_scuffed'],
    },
    photosOnIssueUrls: { type: 'jsonb' },
    accessoriesOnIssue: { type: 'jsonb' },

    // Acknowledgement
    employeeAcknowledgedAt: { type: 'datetime' },
    employeeSignatureUrl: { type: 'string', length: 500 },
    acknowledgementDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },

    // Return
    returnDueAt: { type: 'datetime' },
    reminderCount: { type: 'integer', default: 0 },
    lastReminderAt: { type: 'datetime' },
    returnedAt: { type: 'datetime' },
    receivedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    conditionOnReturn: {
      type: 'enum',
      enumName: 'hr_asset_condition_return_enum',
      enum: ['excellent', 'good', 'fair', 'poor', 'damaged', 'missing_parts', 'not_returned'],
    },
    photosOnReturnUrls: { type: 'jsonb' },
    damageChargeAmount: { type: 'decimal', precision: 18, scale: 2 },
    damageChargeCurrencyCode: { type: 'string', length: 10 },
    damageChargeSalaryComponentId: { type: 'uuid', reference: { table: 'hr_salary_components', field: 'id', onDelete: 'SET NULL' } },

    // AI provenance
    aiProvisioningRunId: { type: 'string', length: 100, help: 'Correlates with an assets.auto_provision_on_hire run.' },
    aiSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    linkedOnboardingTaskId: { type: 'uuid', reference: { table: 'hr_onboarding_tasks', field: 'id', onDelete: 'SET NULL' } },
    linkedExitInterviewId: { type: 'uuid', reference: { table: 'hr_exit_interviews', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_asset_assignment_state_enum',
      enum: ['draft', 'reserved', 'ready_for_pickup', 'issued', 'in_use', 'return_due', 'return_overdue', 'returned', 'lost_by_employee', 'written_off', 'cancelled'],
      default: 'draft',
      required: true,
    },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['assetId', 'issuedAt'] },
    { columns: ['employeeId'] },
    { columns: ['state'] },
    { columns: ['returnDueAt'] },
  ]

  static async actionIssue(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'issued') continue
      await (this as any).update(id, { state: 'issued', issuedAt: r.issuedAt || new Date() })
      eventBus.emit('asset_assignment:issued', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} asset(s) issued`, type: 'success' as const }
  }
  static async actionMarkReturned(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'returned') continue
      await (this as any).update(id, { state: 'returned', returnedAt: new Date() })
      eventBus.emit('asset_assignment:returned', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} asset(s) marked returned`, type: 'success' as const }
  }
}
