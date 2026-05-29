import { BaseModel, Model } from '@buildlish/core'

/**
 * Quality Inspection Line — one checkpoint result captured during an
 * inspection. Snapshots the checkpoint's evaluation criteria at the
 * moment of the inspection so historical results stay interpretable
 * after the master Checkpoint is revised.
 */
@Model({
  tableName: 'ops_quality_inspection_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class QualityInspectionLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    inspectionId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_quality_inspections', field: 'id', onDelete: 'CASCADE' },
    },
    checkpointId: { type: 'uuid', reference: { table: 'ops_quality_checkpoints', field: 'id', onDelete: 'SET NULL' } },

    sequence: { type: 'integer', default: 10 },

    // Snapshot of the checkpoint
    checkpointCode: { type: 'string', length: 60 },
    checkpointName: { type: 'string', length: 200 },
    testType: {
      type: 'enum',
      enumName: 'ops_quality_inspection_line_test_type_enum',
      enum: ['measurement', 'boolean', 'visual', 'text', 'sample', 'attribute'],
      required: true,
    },
    measurementUnit: { type: 'string', length: 30 },
    targetValue: { type: 'decimal', precision: 18, scale: 6 },
    minValue: { type: 'decimal', precision: 18, scale: 6 },
    maxValue: { type: 'decimal', precision: 18, scale: 6 },

    // Captured result — exactly one of these populated
    measuredValue: { type: 'decimal', precision: 18, scale: 6 },             // measurement
    booleanResult: { type: 'boolean' },                                       // boolean
    visualResult: { type: 'string', length: 100 },                            // visual / attribute (option value)
    textResult: { type: 'text' },                                             // text
    sampleDefectsFound: { type: 'integer' },                                  // sample (count of defective items)

    // Outcome
    outcome: {
      type: 'enum',
      enumName: 'ops_quality_inspection_line_outcome_enum',
      enum: ['pending', 'pass', 'fail', 'na'],
      default: 'pending',
      required: true,
    },
    severity: {
      type: 'enum',
      enumName: 'ops_quality_inspection_line_severity_enum',
      enum: ['none', 'minor', 'major', 'critical'],
      default: 'none',
    },
    defectCode: { type: 'string', length: 100 },                              // categorisation
    observation: { type: 'text' },

    // Evidence
    photoUrls: { type: 'jsonb' },
    attachments: { type: 'jsonb' },

    // Re-test
    isRetest: { type: 'boolean', default: false },
    originalLineId: { type: 'uuid', reference: { table: 'ops_quality_inspection_lines', field: 'id', onDelete: 'SET NULL' } },

    inspectedAt: { type: 'datetime' },
    inspectedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['inspectionId', 'sequence'] },
    { columns: ['checkpointId'] },
    { columns: ['outcome'] },
    { columns: ['severity'] },
  ]
}
