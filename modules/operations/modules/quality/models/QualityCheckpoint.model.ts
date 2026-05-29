import { BaseModel, Model } from '@buildlish/core'

/**
 * Quality Checkpoint — a reusable, typed test definition.
 *
 * Test types determine the result UI and pass/fail logic:
 *   - measurement → numeric (must fall within min/max)
 *   - boolean     → pass/fail
 *   - visual      → operator selects from a list (good / minor defect / reject)
 *   - text        → free-text observation (always passes, used for notes)
 *   - sample      → AQL sampling — pass if defects ≤ acceptanceNumber
 *
 * Checkpoints live in a library; Quality Plans pick subsets of them
 * for specific items / processes.
 */
@Model({
  tableName: 'ops_quality_checkpoints',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class QualityCheckpoint extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },
    instructions: { type: 'text' },                                          // how to perform the test

    // Classification
    category: { type: 'string', length: 100 },                               // 'dimension' | 'visual' | 'chemical' | 'electrical' | 'safety'
    testType: {
      type: 'enum',
      enumName: 'ops_quality_checkpoint_test_type_enum',
      enum: ['measurement', 'boolean', 'visual', 'text', 'sample', 'attribute'],
      default: 'measurement',
    },

    // Measurement parameters (testType=measurement)
    measurementUnit: { type: 'string', length: 30 },                         // 'mm' | 'kg' | 'pH' | '°C'
    targetValue: { type: 'decimal', precision: 18, scale: 6 },
    minValue: { type: 'decimal', precision: 18, scale: 6 },
    maxValue: { type: 'decimal', precision: 18, scale: 6 },
    tolerancePlus: { type: 'decimal', precision: 18, scale: 6 },
    toleranceMinus: { type: 'decimal', precision: 18, scale: 6 },

    // Visual / attribute options
    options: { type: 'jsonb' },                                              // [{ value, label, passes: true|false }]

    // Sampling (testType=sample) — single-sampling AQL
    sampleSize: { type: 'integer' },
    acceptanceNumber: { type: 'integer' },                                   // max defects allowed
    rejectionNumber: { type: 'integer' },                                    // ≥ this = reject

    // Severity if failed
    failureSeverity: {
      type: 'enum',
      enumName: 'ops_quality_checkpoint_failure_severity_enum',
      enum: ['minor', 'major', 'critical'],
      default: 'minor',
    },
    autoCreateNcr: { type: 'boolean', default: false },                      // on fail, open an NCR
    requiresPhoto: { type: 'boolean', default: false },
    requiresAttachment: { type: 'boolean', default: false },

    // Equipment / tooling
    requiredEquipment: { type: 'jsonb' },                                    // ['caliper', 'pH-meter']
    calibrationRequired: { type: 'boolean', default: false },

    // Display
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['testType'] },
    { columns: ['category'] },
    { columns: ['isActive'] },
  ]
}
