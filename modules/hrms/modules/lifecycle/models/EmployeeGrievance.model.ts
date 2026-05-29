import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Employee grievance — a formal complaint. Workflow: submitted →
 * acknowledged → investigating → resolution_proposed → resolved /
 * dismissed / escalated. Confidentiality fields drive who can see the
 * record in the views layer — the policy is part of the data so the
 * UI never accidentally reveals the complainant.
 */
@Model({
  tableName: 'hr_employee_grievances',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeGrievance extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    title: { type: 'string', required: true, length: 300 },
    summary: { type: 'text' },
    detailedNarrative: { type: 'text' },

    typeId: { type: 'uuid', reference: { table: 'hr_grievance_types', field: 'id', onDelete: 'SET NULL' } },
    severity: {
      type: 'enum',
      enumName: 'hr_grievance_severity_enum',
      enum: ['low', 'medium', 'high', 'critical', 'protected_disclosure'],
      default: 'medium',
    },

    raisedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    raisedAnonymously: { type: 'boolean', default: false },
    affectedEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    againstEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    isConfidential: { type: 'boolean', default: true },
    isProtectedDisclosure: { type: 'boolean', default: false },
    investigatorEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    investigatorRoleCode: { type: 'string', length: 100 },
    sponsoredByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    raisedAt: { type: 'datetime', default: 'CURRENT_TIMESTAMP' },
    acknowledgedAt: { type: 'datetime' },
    investigationStartedAt: { type: 'datetime' },
    resolutionProposedAt: { type: 'datetime' },
    resolvedAt: { type: 'datetime' },
    escalatedAt: { type: 'datetime' },
    slaResponseDueAt: { type: 'datetime' },
    slaResolutionDueAt: { type: 'datetime' },
    isOverdue: { type: 'boolean', default: false },

    desiredResolution: { type: 'text' },
    proposedResolution: { type: 'text' },
    finalResolution: { type: 'text' },
    resolutionType: {
      type: 'enum',
      enumName: 'hr_grievance_resolution_type_enum',
      enum: ['policy_change', 'training', 'mediation', 'apology', 'warning_issued', 'transfer', 'compensation', 'no_action', 'other'],
    },
    employeeSatisfaction: { type: 'integer' },
    employeeAckAt: { type: 'datetime' },

    relatedDocumentIds: { type: 'jsonb' },
    evidenceUrls: { type: 'jsonb' },
    investigationNotes: { type: 'text' },
    privateHrNote: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_grievance_state_enum',
      enum: ['draft', 'submitted', 'acknowledged', 'investigating', 'resolution_proposed', 'resolved', 'dismissed', 'escalated', 'reopened', 'closed', 'withdrawn'],
      default: 'submitted',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['raisedByEmployeeId'] },
    { columns: ['againstEmployeeId'] },
    { columns: ['state'] },
    { columns: ['severity'] },
    { columns: ['raisedAt'] },
  ]

  static async actionAcknowledge(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state !== 'submitted') continue
      await (this as any).update(id, { state: 'acknowledged', acknowledgedAt: new Date() })
      eventBus.emit('grievance:acknowledged', { ...g, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} grievance(s) acknowledged`, type: 'info' as const }
  }

  static async actionStartInvestigation(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || !['submitted', 'acknowledged'].includes(g.state)) continue
      await (this as any).update(id, { state: 'investigating', investigationStartedAt: new Date() })
      eventBus.emit('grievance:investigating', { ...g, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} grievance(s) under investigation`, type: 'info' as const }
  }

  static async actionResolve(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state === 'resolved') continue
      await (this as any).update(id, { state: 'resolved', resolvedAt: new Date() })
      eventBus.emit('grievance:resolved', { ...g, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} grievance(s) resolved`, type: 'success' as const }
  }

  static async actionEscalate(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g) continue
      await (this as any).update(id, { state: 'escalated', escalatedAt: new Date() })
      eventBus.emit('grievance:escalated', { ...g, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} grievance(s) escalated`, type: 'warning' as const }
  }
}
