import { BaseModel, Model } from '@buildlish/core'

/**
 * ConsolidationMap — how each member entity rolls up into a group.
 * Captures ownership %, consolidation method, and account-to-group-CoA
 * mapping. One row per (group × member entity) per effective period.
 */
@Model({
  tableName: 'acc_consolidation_maps',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ConsolidationMap extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    groupId: { type: 'uuid', required: true, reference: { table: 'acc_consolidation_groups', field: 'id', onDelete: 'CASCADE' } },
    memberCompanyId: { type: 'uuid', required: true, reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },

    method: {
      type: 'enum',
      enumName: 'acc_consolidation_method_enum',
      enum: ['full', 'proportionate', 'equity', 'cost', 'excluded'],
      required: true,
      default: 'full',
    },
    ownershipPct: { type: 'decimal', precision: 9, scale: 4, default: '100.0000' },
    minorityInterestPct: { type: 'decimal', precision: 9, scale: 4 },

    // ─── Functional vs presentation currency ───────────────────────
    functionalCurrencyCode: { type: 'string', length: 3 },                                        // entity's books currency

    // ─── Account remapping (entity CoA → group CoA) ────────────────
    accountMappingMode: {
      type: 'enum',
      enumName: 'acc_consolidation_account_map_mode_enum',
      enum: ['same_codes', 'translation_table', 'rule_engine'],
      default: 'same_codes',
    },
    accountMapping: { type: 'jsonb' },                                                            // {entityAccountCode: groupAccountCode}

    // ─── Validity ──────────────────────────────────────────────────
    effectiveFrom: { type: 'date', required: true },
    effectiveTo: { type: 'date' },

    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['groupId', 'memberCompanyId', 'effectiveFrom'] },
    { columns: ['memberCompanyId'] },
    { columns: ['method'] },
    { columns: ['isActive'] },
  ]
}
