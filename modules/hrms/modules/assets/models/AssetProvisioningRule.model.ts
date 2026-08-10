import { BaseModel, Model } from '@buildlish/core'

/**
 * AssetProvisioningRule — role/department/branch → asset set. The
 * `assets.auto_provision_on_hire` skill consumes these rows and, on
 * an employee hire (or role change), emits AiSuggestions to create
 * an AssetAssignment for each rule match.
 *
 * Rules are additive and specificity-scored: exact role + branch
 * beats role-only beats department-only beats company-default.
 */
@Model({
  tableName: 'hr_asset_provisioning_rules',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Rule mapping a target audience (role / department / branch) to an asset set the auto-provisioner will propose.',
    module: 'hrms.assets',
    nameField: 'name',
    summaryFields: ['code', 'name', 'targetJobPositionId', 'targetDepartmentId', 'targetBranchId', 'assetCategoryId', 'isActive'],
  },
})
export class AssetProvisioningRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    sequence: { type: 'integer', default: 10 },

    // Targeting
    targetJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'CASCADE' } },
    targetDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'CASCADE' } },
    targetBranchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'CASCADE' } },
    targetEmploymentTypes: { type: 'jsonb' },
    targetSeniorityLevels: { type: 'jsonb' },
    targetWorkMode: {
      type: 'enum',
      enumName: 'hr_asset_rule_workmode_enum',
      enum: ['any', 'in_office', 'hybrid', 'remote', 'field'],
      default: 'any',
    },
    targetCountryCode: { type: 'string', length: 5 },

    // What to provision
    assetCategoryId: { type: 'uuid', required: true, reference: { table: 'hr_asset_categories', field: 'id', onDelete: 'CASCADE' } },
    preferredModel: { type: 'string', length: 200 },
    minQuantity: { type: 'integer', default: 1 },

    // Timing
    provisionOnEvent: {
      type: 'enum',
      enumName: 'hr_asset_rule_event_enum',
      enum: ['hire', 'role_change', 'promotion', 'transfer', 'refresh_cycle', 'wfh_election', 'travel_start', 'other'],
      default: 'hire',
    },
    leadTimeDays: { type: 'integer', default: 0 },
    coolDownMonths: { type: 'integer', help: 'Do not re-provision the same category within this many months.' },

    // Auto-behaviour
    autoAssignEnabled: { type: 'boolean', default: false },
    autoAssignConfidenceThreshold: { type: 'decimal', precision: 4, scale: 3, default: 0.9 },
    requiresManagerApproval: { type: 'boolean', default: false },
    requiresItApproval: { type: 'boolean', default: true },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['assetCategoryId'] },
    { columns: ['targetJobPositionId'] },
    { columns: ['targetDepartmentId'] },
    { columns: ['targetBranchId'] },
    { columns: ['provisionOnEvent'] },
  ]
}
