import { BaseModel, Model, eventBus, ModelRegistry } from '@buildlish/core'

/**
 * Employee transfer — inter-company / inter-department / inter-location
 * movement. Distinct from promotion: a transfer doesn't necessarily
 * change grade or salary (though it can). Carries relocation
 * allowance + tax implications fields that promotions don't need.
 */
@Model({
  tableName: 'hr_employee_transfers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeTransfer extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    transferDate: { type: 'date', required: true, default: 'CURRENT_DATE' },
    effectiveDate: { type: 'date', required: true },

    transferType: {
      type: 'enum',
      enumName: 'hr_transfer_type_enum',
      enum: ['inter_department', 'inter_company', 'inter_location', 'inter_country', 'project_assignment', 'secondment', 'deputation', 'permanent', 'temporary'],
      default: 'inter_department',
    },

    previousCompanyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    newCompanyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    previousDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    newDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    previousManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    newManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    previousJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    newJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },

    previousLocationCity: { type: 'string', length: 100 },
    previousLocationCountry: { type: 'string', length: 100 },
    newLocationCity: { type: 'string', length: 100 },
    newLocationCountry: { type: 'string', length: 100 },
    previousWorkMode: {
      type: 'enum',
      enumName: 'hr_transfer_prev_workmode_enum',
      enum: ['on_site', 'remote', 'hybrid'],
    },
    newWorkMode: {
      type: 'enum',
      enumName: 'hr_transfer_new_workmode_enum',
      enum: ['on_site', 'remote', 'hybrid'],
    },

    isPaidByNewCompany: { type: 'boolean', default: true },
    relocationAllowance: { type: 'decimal', precision: 18, scale: 2 },
    relocationCurrencyCode: { type: 'string', length: 10 },
    relocationSupport: { type: 'jsonb' },
    visaRequired: { type: 'boolean', default: false },
    visaStatus: {
      type: 'enum',
      enumName: 'hr_transfer_visa_status_enum',
      enum: ['not_applicable', 'pending', 'applied', 'approved', 'rejected', 'received'],
    },

    returnDate: { type: 'date' },
    secondmentDurationMonths: { type: 'integer' },
    secondmentDeliverable: { type: 'text' },

    justification: { type: 'text' },
    initiatedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    managerApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    communicatedAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_transfer_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'visa_in_progress', 'communicated', 'effective', 'rejected', 'cancelled', 'reverted'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'effectiveDate'] },
    { columns: ['state'] },
    { columns: ['transferType'] },
  ]

  static async actionApprove(ids: string[]) {
    const EmployeeModel = ModelRegistry.getAllModels().get('hr_employees') as any
    for (const id of ids) {
      const t: any = await (this as any).findById(id)
      if (!t || !['draft', 'pending_approval'].includes(t.state)) continue
      await (this as any).update(id, { state: 'approved', hrApprovedAt: new Date() })
      if (EmployeeModel) {
        const patch: any = {}
        if (t.newDepartmentId) patch.departmentId = t.newDepartmentId
        if (t.newManagerId) patch.managerId = t.newManagerId
        if (t.newJobPositionId) patch.jobPositionId = t.newJobPositionId
        if (t.newCompanyId) patch.companyId = t.newCompanyId
        if (t.newLocationCity) patch.addressCity = t.newLocationCity
        if (t.newLocationCountry) patch.addressCountry = t.newLocationCountry
        if (t.newWorkMode) patch.workMode = t.newWorkMode
        if (Object.keys(patch).length > 0) {
          try { await EmployeeModel.update(t.employeeId, patch) } catch {}
        }
      }
      eventBus.emit('employee_transfer:approved', { ...t, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} transfer(s) approved`, type: 'success' as const }
  }
}
