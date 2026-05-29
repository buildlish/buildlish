import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Retention alert — fired when an employee's risk band worsens, when
 * a single critical signal fires (e.g. grievance + 9-box HiPo), or
 * when a regrettable-loss prediction crosses a threshold. Carries an
 * acknowledgement + intervention workflow so HR / manager can record
 * what action they took.
 */
@Model({
  tableName: 'hr_retention_alerts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RetentionAlert extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrBusinessPartnerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    scoreId: { type: 'uuid', reference: { table: 'hr_employee_retention_scores', field: 'id', onDelete: 'SET NULL' } },

    alertKind: {
      type: 'enum',
      enumName: 'hr_retention_alert_kind_enum',
      enum: ['band_worsened', 'imminent_risk_entered', 'high_risk_entered', 'regrettable_loss_predicted', 'critical_skill_at_risk', 'hipo_at_risk', 'successor_at_risk', 'mass_team_risk', 'manager_team_attrition_high', 'compensation_action_recommended', 'career_action_recommended', 'wellbeing_intervention_needed', 'composite'],
      required: true,
    },

    currentBand: { type: 'string', length: 60 },
    previousBand: { type: 'string', length: 60 },
    currentScore: { type: 'decimal', precision: 5, scale: 2 },
    triggerReason: { type: 'string', length: 200 },
    triggerSignalCodes: { type: 'jsonb' },

    severity: {
      type: 'enum',
      enumName: 'hr_retention_alert_severity_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      required: true,
    },

    suggestedActions: { type: 'jsonb' },
    suggestedRetentionLevers: { type: 'jsonb' },
    recommendedConversationOwner: {
      type: 'enum',
      enumName: 'hr_retention_alert_owner_enum',
      enum: ['manager', 'skip_manager', 'hr_business_partner', 'head_of_function', 'ceo', 'mentor', 'compensation', 'wellbeing'],
    },

    acknowledgedAt: { type: 'datetime' },
    acknowledgedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    interventionTaken: { type: 'text' },
    interventionKind: {
      type: 'enum',
      enumName: 'hr_retention_alert_intervention_enum',
      enum: ['career_conversation', 'comp_adjustment', 'role_change', 'manager_change', 'workload_reduction', 'mentor_assigned', 'stretch_assignment', 'reward_bonus', 'equity_refresh', 'training', 'wellbeing_support', 'recognition', 'transfer', 'no_action', 'other'],
    },
    interventionAt: { type: 'datetime' },
    outcomeKnown: { type: 'boolean', default: false },
    outcomeKind: {
      type: 'enum',
      enumName: 'hr_retention_alert_outcome_enum',
      enum: ['retained', 'still_at_risk', 'departed', 'transferred', 'unknown'],
    },
    outcomeAt: { type: 'datetime' },
    outcomeNote: { type: 'text' },

    stayInterviewId: { type: 'uuid', reference: { table: 'hr_stay_interviews', field: 'id', onDelete: 'SET NULL' } },
    careerConversationId: { type: 'uuid', reference: { table: 'hr_career_conversations', field: 'id', onDelete: 'SET NULL' } },
    bonusId: { type: 'uuid', reference: { table: 'hr_bonuses', field: 'id', onDelete: 'SET NULL' } },
    salaryRevisionId: { type: 'uuid', reference: { table: 'hr_salary_revisions', field: 'id', onDelete: 'SET NULL' } },

    snoozedUntil: { type: 'datetime' },
    snoozedReason: { type: 'string', length: 200 },

    state: {
      type: 'enum',
      enumName: 'hr_retention_alert_state_enum',
      enum: ['open', 'acknowledged', 'in_progress', 'intervened', 'resolved', 'snoozed', 'dismissed', 'expired'],
      default: 'open',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'createdAt'] },
    { columns: ['managerEmployeeId', 'state'] },
    { columns: ['severity'] },
    { columns: ['alertKind'] },
    { columns: ['state'] },
  ]

  static async actionAcknowledge(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'open') continue
      await (this as any).update(id, { state: 'acknowledged', acknowledgedAt: new Date() })
      eventBus.emit('retention_alert:acknowledged', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} alert(s) acknowledged`, type: 'info' as const }
  }

  static async actionRecordIntervention(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || ['resolved', 'dismissed'].includes(a.state)) continue
      await (this as any).update(id, { state: 'intervened', interventionAt: new Date() })
      eventBus.emit('retention_alert:intervened', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} intervention(s) recorded`, type: 'success' as const }
  }

  static async actionResolve(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'resolved') continue
      await (this as any).update(id, { state: 'resolved', outcomeKind: 'retained', outcomeAt: new Date() })
      eventBus.emit('retention_alert:resolved', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} alert(s) resolved`, type: 'success' as const }
  }

  static async actionDismiss(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'dismissed') continue
      await (this as any).update(id, { state: 'dismissed' })
      eventBus.emit('retention_alert:dismissed', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} alert(s) dismissed`, type: 'warning' as const }
  }
}
