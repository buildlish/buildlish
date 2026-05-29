import { BaseModel, Model } from '@buildlish/core'

/**
 * CrmStage — a column in a pipeline. Drives the kanban board and
 * weighted-forecast math (probability × expectedRevenue).
 *
 * Stages are scoped to a pipeline; one stage can belong to exactly
 * one pipeline. The won/lost flags drive lifecycle transitions:
 *   • isWon  — moving a lead here closes it as a win
 *   • isLost — closes as a loss (lost_reason required by UI)
 */
@Model({
  tableName: 'crm_stages',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CrmStage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    pipelineId: {
      type: 'uuid', required: true,
      reference: { table: 'crm_pipelines', field: 'id', onDelete: 'CASCADE' },
    },

    name:        { type: 'string', required: true, length: 120 },
    code:        { type: 'string', length: 60,
                   help: 'Stable id used by automations and reports' },
    description: { type: 'text' },
    requirements: { type: 'text',
                    help: 'Exit-criteria checklist shown as a tooltip on the kanban column' },

    sequence:    { type: 'integer', default: 10, index: true },
    probability: { type: 'decimal', precision: 5, scale: 2, default: 10,
                   help: 'Default win probability % when a deal sits in this stage' },

    // Lifecycle flags — exactly one isWon and one isLost per pipeline by convention.
    isWon:  { type: 'boolean', default: false, index: true },
    isLost: { type: 'boolean', default: false, index: true },

    fold:  { type: 'boolean', default: false,
             help: 'Collapsed by default in the kanban view (won/lost usually fold)' },

    color: { type: 'color' },
    icon:  { type: 'string', length: 60 },

    isActive: { type: 'boolean', default: true, index: true },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['pipelineId', 'sequence'] },
    { columns: ['isActive'] },
  ]
}
