import { BaseModel, Model } from '@buildlish/core'

/**
 * Appraisal rating — one row per competency / value / KPI line on an
 * appraisal, with separate self & manager scores. Kept normalised so
 * the report layer can pivot any way the org wants without schema
 * changes.
 */
@Model({
  tableName: 'hr_appraisal_ratings',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AppraisalRating extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    appraisalId: { type: 'uuid', required: true, reference: { table: 'hr_appraisals', field: 'id', onDelete: 'CASCADE' } },

    dimension: {
      type: 'enum',
      enumName: 'hr_appraisal_rating_dimension_enum',
      enum: ['competency', 'value', 'goal', 'kpi', 'behavior', 'other'],
      required: true,
    },
    code: { type: 'string', length: 60 },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    weight: { type: 'decimal', precision: 5, scale: 2, default: '10' },

    selfRating: { type: 'decimal', precision: 5, scale: 2 },
    selfComment: { type: 'text' },
    managerRating: { type: 'decimal', precision: 5, scale: 2 },
    managerComment: { type: 'text' },
    finalRating: { type: 'decimal', precision: 5, scale: 2 },
    finalComment: { type: 'text' },

    goalId: { type: 'uuid', reference: { table: 'hr_goals', field: 'id', onDelete: 'SET NULL' } },
    kpiId: { type: 'uuid', reference: { table: 'hr_kpis', field: 'id', onDelete: 'SET NULL' } },

    sequence: { type: 'integer', default: 10 },
  }

  static indexes = [
    { columns: ['appraisalId', 'dimension', 'sequence'] },
  ]
}
