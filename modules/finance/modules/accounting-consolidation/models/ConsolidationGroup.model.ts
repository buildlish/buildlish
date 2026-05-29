import { BaseModel, Model } from '@buildlish/core'

/**
 * ConsolidationGroup — the parent reporting entity (the "group" you
 * consolidate up to). Owns the consolidation chart of accounts mapping,
 * the presentation currency, and the policies that drive runs.
 */
@Model({
  tableName: 'acc_consolidation_groups',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ConsolidationGroup extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    presentationCurrencyCode: { type: 'string', length: 3, required: true },
    presentationCurrencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    parentGroupId: { type: 'uuid', reference: { table: 'acc_consolidation_groups', field: 'id', onDelete: 'SET NULL' } },
    parentPath: { type: 'string', length: 1000 },                                                 // materialised tree

    // ─── Policies ───────────────────────────────────────────────────
    standardsBasis: {
      type: 'enum',
      enumName: 'acc_consolidation_standards_basis_enum',
      enum: ['ifrs', 'us_gaap', 'uk_gaap', 'ind_as', 'socpa', 'local_gaap', 'mixed'],
      default: 'ifrs',
    },
    translationMethod: {
      type: 'enum',
      enumName: 'acc_consolidation_translation_method_enum',
      enum: ['current_rate', 'temporal', 'monetary_nonmonetary'],
      default: 'current_rate',
    },
    intercompanyAccountIds: { type: 'jsonb' },                                                    // accounts to look at for elimination

    // ─── Reporting cadence ─────────────────────────────────────────
    cadence: {
      type: 'enum',
      enumName: 'acc_consolidation_cadence_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'on_demand'],
      default: 'monthly',
    },

    isActive: { type: 'boolean', default: true, required: true },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentGroupId'] },
    { columns: ['isActive'] },
  ]
}
