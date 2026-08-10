import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * HrCase — a single HR helpdesk case. Everything an employee raises
 * or an HRBP opens on someone's behalf flows through here. Sensitive
 * cases (harassment, whistleblower, ethics) are ACL-locked to a
 * confidential subset by the type's `isConfidential` flag.
 */
@Model({
  tableName: 'hr_cases',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'An HR helpdesk case: subject, description, employee, assignment, SLA, resolution.',
    module: 'hrms.cases',
    nameField: 'code',
    summaryFields: ['code', 'subject', 'caseTypeId', 'severity', 'assignedToEmployeeId', 'state'],
  },
})
export class HrCase extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    subject: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    caseTypeId: { type: 'uuid', required: true, reference: { table: 'hr_case_types', field: 'id', onDelete: 'RESTRICT' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    reporterEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    subjectEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' }, help: 'The person the case is about (may differ from reporter).' },
    isAnonymous: { type: 'boolean', default: false },
    anonymousToken: { type: 'string', length: 100 },

    // Severity + urgency
    severity: {
      type: 'enum',
      enumName: 'hr_case_severity_enum',
      enum: ['low', 'normal', 'high', 'urgent', 'critical'],
      default: 'normal',
    },
    urgency: {
      type: 'enum',
      enumName: 'hr_case_urgency_enum',
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },
    isConfidential: { type: 'boolean', default: false },
    isSensitive: { type: 'boolean', default: false },

    // Assignment
    assignedToEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    assignedTeamCode: { type: 'string', length: 100 },
    assignedAt: { type: 'datetime' },
    escalatedToEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    escalatedAt: { type: 'datetime' },
    escalationReason: { type: 'text' },

    // SLA
    slaFirstResponseDueAt: { type: 'datetime' },
    firstResponseAt: { type: 'datetime' },
    slaResolutionDueAt: { type: 'datetime' },
    resolvedAt: { type: 'datetime' },
    isSlaBreached: { type: 'boolean', default: false },
    riskOfSlaBreach: { type: 'boolean', default: false },
    aiSlaBreachProbability: { type: 'decimal', precision: 4, scale: 3 },

    // Resolution
    resolutionSummary: { type: 'text' },
    resolutionKind: {
      type: 'enum',
      enumName: 'hr_case_resolution_kind_enum',
      enum: ['answered', 'policy_change', 'training_delivered', 'mediation', 'investigation_opened', 'referred_external', 'no_action_required', 'duplicate', 'other'],
    },
    satisfactionScore: { type: 'integer', help: '1..5 employee-declared.' },
    satisfactionNote: { type: 'text' },

    // Investigation (for sensitive cases)
    investigationOpenedAt: { type: 'datetime' },
    investigationClosedAt: { type: 'datetime' },
    investigationFindingsUrl: { type: 'string', length: 500 },
    disciplinaryActionTaken: { type: 'boolean', default: false },
    disciplinaryActionSummary: { type: 'text' },
    externalReportedAt: { type: 'datetime' },
    externalReportReference: { type: 'string', length: 200 },

    // Links
    linkedGrievanceId: { type: 'uuid', reference: { table: 'hr_employee_grievances', field: 'id', onDelete: 'SET NULL' } },
    linkedPipId: { type: 'uuid', reference: { table: 'hr_performance_improvement_plans', field: 'id', onDelete: 'SET NULL' } },
    linkedKnowledgeArticleIds: { type: 'jsonb' },

    // AI
    aiSuggestedTypeId: { type: 'uuid', reference: { table: 'hr_case_types', field: 'id', onDelete: 'SET NULL' } },
    aiSuggestedAssigneeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    aiTriageConfidence: { type: 'decimal', precision: 4, scale: 3 },
    aiSummary: { type: 'text' },
    aiSentiment: {
      type: 'enum',
      enumName: 'hr_case_ai_sentiment_enum',
      enum: ['positive', 'neutral', 'concerned', 'frustrated', 'distressed', 'angry'],
    },

    tags: { type: 'jsonb' },
    watcherEmployeeIds: { type: 'jsonb' },

    state: {
      type: 'enum',
      enumName: 'hr_case_state_enum',
      enum: ['draft', 'open', 'in_triage', 'assigned', 'awaiting_reporter', 'investigation', 'awaiting_external', 'resolved', 'closed', 'reopened', 'cancelled'],
      default: 'open',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['caseTypeId'] },
    { columns: ['reporterEmployeeId'] },
    { columns: ['assignedToEmployeeId'] },
    { columns: ['state'] },
    { columns: ['severity'] },
    { columns: ['slaResolutionDueAt'] },
  ]

  static async actionResolve(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { state: 'resolved', resolvedAt: new Date() })
      eventBus.emit('hr_case:resolved', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} case(s) resolved`, type: 'success' as const }
  }
  static async actionEscalate(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { escalatedAt: new Date() })
      eventBus.emit('hr_case:escalated', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} case(s) escalated`, type: 'warning' as const }
  }
}
