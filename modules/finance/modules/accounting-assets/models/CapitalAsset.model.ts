import { BaseModel, Model } from '@buildlish/core'

/**
 * CapitalAsset — a tangible or intangible long-lived asset on the
 * balance sheet (vehicle, machine, building, software licence, patent).
 *
 * Better than Odoo's `account.asset`:
 *   - First-class `assetKind` (tangible / intangible / right_of_use / biological)
 *     so IFRS 16 / IAS 41 reports filter without joining a category table.
 *   - Built-in component model (parent/child) — a building can host an
 *     HVAC sub-asset with its own depreciation life. Odoo needs split-and-merge.
 *   - Native impairment tracking (`impairmentAmount`, `impairmentDate`) —
 *     not a hack via a manual journal.
 *   - Serial/lot back-reference (`stockUnitId`) so a high-value piece
 *     of inventory can become a capitalised asset without manual entry.
 */
@Model({
  tableName: 'acc_capital_assets',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CapitalAsset extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // CAP-2026-00001
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    assetKind: {
      type: 'enum',
      enumName: 'acc_asset_kind_enum',
      enum: ['tangible', 'intangible', 'right_of_use', 'biological', 'investment_property'],
      required: true,
      default: 'tangible',
    },

    categoryCode: { type: 'string', length: 60 },                               // e.g. 'vehicle_fleet', 'office_equipment'

    // ─── Hierarchy (components of a larger asset) ───────────────────
    parentId: { type: 'uuid', reference: { table: 'acc_capital_assets', field: 'id', onDelete: 'SET NULL' } },
    parentPath: { type: 'string', length: 1000 },                               // '/uuid1/uuid2/uuid3' materialised
    isComponent: { type: 'boolean', default: false },

    // ─── Cost & residual ────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    purchaseCost: { type: 'decimal', precision: 24, scale: 6, required: true },
    capitalizedCost: { type: 'decimal', precision: 24, scale: 6 },              // purchaseCost + capitalised expenses
    residualValue: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    depreciableBase: { type: 'decimal', precision: 24, scale: 6 },              // capitalizedCost − residual
    accumulatedDepreciation: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    netBookValue: { type: 'decimal', precision: 24, scale: 6 },                 // computed live
    impairmentAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ─── Dates ──────────────────────────────────────────────────────
    acquisitionDate: { type: 'date', required: true },
    inServiceDate: { type: 'date' },                                            // depreciation starts
    plannedRetirementDate: { type: 'date' },
    disposalDate: { type: 'date' },
    impairmentDate: { type: 'date' },

    // ─── Posting linkage ────────────────────────────────────────────
    assetAccountId: { type: 'uuid', required: true, reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' } },
    depreciationExpenseAccountId: { type: 'uuid', required: true, reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' } },
    accumulatedDepreciationAccountId: { type: 'uuid', required: true, reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' } },
    impairmentAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    disposalGainAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    disposalLossAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },

    // ─── Sourcing ───────────────────────────────────────────────────
    vendorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    sourceInvoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    stockUnitId: { type: 'uuid', reference: { table: 'ops_stock_units', field: 'id', onDelete: 'SET NULL' } },     // when capitalising from inventory

    // ─── Multi-dim ──────────────────────────────────────────────────
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    custodianUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    locationLabel: { type: 'string', length: 200 },                             // free text — physical placement
    serialNumber: { type: 'string', length: 100 },
    tagNumber: { type: 'string', length: 100 },                                 // asset tag / barcode

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_asset_state_enum',
      enum: ['draft', 'in_service', 'idle', 'impaired', 'disposed', 'sold', 'lost', 'returned_to_lessor'],
      required: true,
      default: 'draft',
    },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['assetKind', 'state'] },
    { columns: ['parentId'] },
    { columns: ['categoryCode'] },
    { columns: ['departmentId'] },
    { columns: ['custodianUserId'] },
    { columns: ['serialNumber'] },
    { columns: ['tagNumber'] },
    { columns: ['acquisitionDate'] },
  ]
}
