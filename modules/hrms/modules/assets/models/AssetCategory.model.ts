import { BaseModel, Model } from '@buildlish/core'

/**
 * AssetCategory — laptops / phones / badges / desks / accounts.
 * Governs default lifetime, refresh cycle, cost profile, and which
 * IT provisioning skill picks it up.
 */
@Model({
  tableName: 'hr_asset_categories',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Category of physical or digital asset assigned to employees.',
    module: 'hrms.assets',
    nameField: 'name',
    summaryFields: ['code', 'name', 'kind', 'refreshCycleMonths', 'isActive'],
  },
})
export class AssetCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    icon: { type: 'string', length: 60 },
    kind: {
      type: 'enum',
      enumName: 'hr_asset_kind_enum',
      enum: ['laptop', 'desktop', 'monitor', 'phone', 'tablet', 'sim_card', 'badge', 'key_card', 'peripheral', 'headset', 'webcam', 'docking_station', 'chair', 'desk', 'vehicle', 'uniform', 'ppe', 'tools', 'software_license', 'sso_account', 'email_account', 'vpn_account', 'application_grant', 'cloud_credit', 'gpu_quota', 'other'],
      required: true,
    },
    isPhysical: { type: 'boolean', default: true },
    isDigital: { type: 'boolean', default: false },
    isTrackedIndividually: { type: 'boolean', default: true, help: 'False for consumables (headsets, keyboards) where identical items are pooled.' },
    requiresSerialNumber: { type: 'boolean', default: true },
    requiresAcknowledgement: { type: 'boolean', default: true },
    requiresReturnOnExit: { type: 'boolean', default: true },
    refreshCycleMonths: { type: 'integer' },
    typicalUnitCost: { type: 'decimal', precision: 18, scale: 2 },
    typicalCurrencyCode: { type: 'string', length: 10 },
    depreciationMethod: {
      type: 'enum',
      enumName: 'hr_asset_depreciation_enum',
      enum: ['none', 'straight_line', 'declining_balance', 'usage_based'],
      default: 'none',
    },
    depreciationMonths: { type: 'integer' },
    glAssetAccountCode: { type: 'string', length: 60 },
    glDepreciationAccountCode: { type: 'string', length: 60 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['kind'] },
    { columns: ['isActive'] },
  ]
}
