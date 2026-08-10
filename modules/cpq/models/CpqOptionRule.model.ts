import { BaseModel, Model } from '@buildlish/core'

/**
 * CpqOptionRule — conditional logic that mutates option visibility,
 * eligibility, default, or price when other options are chosen.
 * Examples: "if engine = electric, hide fuel-type"; "if memory ≥ 64GB
 * and CPU = M3 Max, require thermal pack"; "if subscription length ≥
 * 3y, give 15% discount".
 */
@Model({ tableName: 'cpq_option_rules', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class CpqOptionRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    configuratorId: { type: 'uuid', required: true, reference: { table: 'cpq_configurators', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', required: true, length: 60 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    ruleKind: {
      type: 'enum', enumName: 'cpq_option_rule_kind_enum',
      enum: ['require', 'exclude', 'auto_select', 'auto_deselect', 'show_option', 'hide_option', 'enable_option', 'disable_option', 'set_default', 'override_price', 'apply_discount', 'add_bundle_item', 'remove_bundle_item', 'force_approval', 'compatibility_warning', 'validation_block'],
      required: true, default: 'require',
    },
    whenExpression: { type: 'text' },
    triggerOptionIdsJson: { type: 'jsonb' },
    triggerValuesJson: { type: 'jsonb' },
    targetOptionIdsJson: { type: 'jsonb' },
    targetValuesJson: { type: 'jsonb' },
    overridePriceAmount: { type: 'decimal', precision: 18, scale: 4 },
    discountPctApplied: { type: 'decimal', precision: 5, scale: 2 },
    addsBundleVariantIdsJson: { type: 'jsonb' },
    warningMessage: { type: 'string', length: 500 },
    blockReason: { type: 'string', length: 500 },
    severity: {
      type: 'enum', enumName: 'cpq_option_rule_severity_enum',
      enum: ['info', 'suggestion', 'warning', 'block', 'critical_block'],
      default: 'warning',
    },
    priority: { type: 'integer', default: 100 },
    stopFurtherRules: { type: 'boolean', default: false },
    timesTriggered: { type: 'integer', default: 0 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['configuratorId', 'code'], unique: true },
    { columns: ['configuratorId', 'isActive', 'priority'] },
    { columns: ['ruleKind'] },
  ]
}
