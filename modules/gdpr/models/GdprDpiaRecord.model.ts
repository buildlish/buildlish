import { BaseModel, Model } from '@buildlish/core'

/**
 * GdprDpiaRecord — Data Protection Impact Assessment. Required under
 * GDPR Article 35 whenever processing is "likely to result in high
 * risk" (large-scale special-category data, automated decisioning,
 * systematic monitoring). Holds the scope, risk findings, mitigations,
 * DPO sign-off, and the optional regulator prior-consultation trail.
 */
@Model({ tableName: 'gdpr_dpia_records', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class GdprDpiaRecord extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    title: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    triggerKind: {
      type: 'enum', enumName: 'gdpr_dpia_trigger_kind_enum',
      enum: ['systematic_monitoring_large_scale', 'special_category_large_scale', 'criminal_data_processing', 'biometric_identification', 'genetic_processing', 'automated_decisioning_with_legal_effect', 'vulnerable_data_subjects', 'new_technology_high_risk', 'cross_border_high_risk', 'data_matching_combining', 'innovative_use_of_processing', 'regulator_requirement', 'voluntary_best_practice'],
      required: true, default: 'new_technology_high_risk',
    },
    state: {
      type: 'enum', enumName: 'gdpr_dpia_state_enum',
      enum: ['draft', 'in_consultation', 'awaiting_dpo_review', 'requires_mitigation', 'awaiting_regulator_consultation', 'approved', 'rejected_too_high_risk', 'live_monitoring', 'closed_archived', 'superseded'],
      required: true, default: 'draft',
    },
    processingActivityName: { type: 'string', length: 300 },
    purposeJustification: { type: 'text' },
    necessityJustification: { type: 'text' },
    proportionalityJustification: { type: 'text' },
    dataSubjectsAffectedDescription: { type: 'text' },
    dataCategoriesProcessedJson: { type: 'jsonb' },
    relatedDataMapEntryIdsJson: { type: 'jsonb' },
    risksIdentifiedJson: { type: 'jsonb' },
    mitigationsAppliedJson: { type: 'jsonb' },
    residualRiskLevel: {
      type: 'enum', enumName: 'gdpr_dpia_residual_risk_level_enum',
      enum: ['low', 'medium', 'high', 'very_high'],
      default: 'low',
    },
    consultedStakeholdersJson: { type: 'jsonb' },
    consultedDataSubjects: { type: 'boolean', default: false },
    dpoUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    dpoOpinionText: { type: 'text' },
    dpoSignedOffAt: { type: 'datetime' },
    regulatorConsultedAt: { type: 'datetime' },
    regulatorOpinionText: { type: 'text' },
    nextReviewDueAt: { type: 'date' },
    documentUrl: { type: 'string', length: 1000 },
    relatedProcessorIdsJson: { type: 'jsonb' },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'residualRiskLevel'] },
    { columns: ['nextReviewDueAt'] },
  ]
}
