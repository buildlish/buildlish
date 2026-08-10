import { BaseModel, Model } from '@buildlish/core'

/**
 * AssetEvent — append-only timeline of *anything* that happens to a
 * CapitalAsset other than scheduled depreciation: capitalisation,
 * additions (improvements), revaluation, impairment, partial disposal,
 * disposal, transfer between custodians/locations.
 *
 * Replaces Odoo's separate `account.asset.modification` + manual chatter
 * notes with one auditable log every report can hang off.
 */
@Model({
  tableName: 'acc_asset_events',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AssetEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    assetId: { type: 'uuid', required: true, reference: { table: 'acc_capital_assets', field: 'id', onDelete: 'CASCADE' } },

    eventKind: {
      type: 'enum',
      enumName: 'acc_asset_event_kind_enum',
      enum: ['capitalize', 'place_in_service', 'addition', 'revaluation_up', 'revaluation_down', 'impairment', 'partial_disposal', 'full_disposal', 'sale', 'scrap', 'transfer_custodian', 'transfer_location', 'transfer_department', 'lease_renewal', 'plan_change', 'note'],
      required: true,
    },

    eventDate: { type: 'date', required: true },
    occurredAt: { type: 'datetime' },

    // ─── Financial impact (optional — set when kind has GL effect) ──
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    amount: { type: 'decimal', precision: 24, scale: 6 },                       // +addition / −disposal / signed
    proceedsAmount: { type: 'decimal', precision: 24, scale: 6 },               // sale proceeds, if any
    gainLossAmount: { type: 'decimal', precision: 24, scale: 6 },

    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    triggersPlanChange: { type: 'boolean', default: false },
    newPlanId: { type: 'uuid', reference: { table: 'acc_depreciation_plans', field: 'id', onDelete: 'SET NULL' } },

    // ─── Counterparty / context ─────────────────────────────────────
    counterpartyId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },        // buyer on disposal, etc.
    newCustodianUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    newDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    newLocationLabel: { type: 'string', length: 200 },

    initiatedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    documentRefs: { type: 'jsonb' },                                            // [{kind, url}]

    reason: { type: 'string', length: 300 },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['assetId', 'eventDate'] },
    { columns: ['eventKind'] },
    { columns: ['journalEntryId'] },
  ]
}
