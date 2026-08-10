import { BaseModel, Model } from '@buildlish/core'

/**
 * Account Purpose — symbolic name that posting rules use instead of a
 * hardcoded account code.
 *
 *   Posting rule says:    "Dr 'ar', Cr 'output_tax'"
 *   AccountPurpose binds: ar          → Account 1200 (Trade Receivables)
 *                         output_tax  → Account 2200 (VAT Payable)
 *
 * This is the killer indirection neither Odoo nor ERPNext have. You can:
 *   - Switch from US GAAP CoA to IFRS by re-binding purposes, with
 *     ZERO code changes to posting rules
 *   - Run two companies in one tenant on different CoAs
 *   - Override per partner ("VIP customers go to a separate AR account")
 *   - Override per product category (handled via ProductCategory fields)
 *   - Override per branch / department / currency
 *
 * The purpose CODE itself is universal (`ar`, `ap`, `cogs`, `bank`,
 * `output_tax`, `input_tax`, `fx_gain`, `fx_loss`, ...). The binding
 * (purpose → account) is per-tenant + per-company.
 *
 * Resolution order at posting time:
 *   1. companyId + currencyCode (e.g. AR for USD vs AR for EUR)
 *   2. companyId (no currency filter)
 *   3. global (no companyId, no currencyCode)
 */
@Model({
  tableName: 'acc_account_purposes',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AccountPurpose extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // The symbolic key rules reference (e.g. 'ar', 'cogs', 'output_tax').
    // See `data/account_purposes.ts` for the canonical list.
    code: { type: 'string', required: true, length: 60 },

    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Scope of the binding (most specific wins)
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    // The actual account this purpose resolves to
    accountId: {
      type: 'uuid',
      required: true,
      reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' },
    },

    // Optional: when set, this purpose only applies for one partner
    // (e.g. "AR account for partner X = special-customer-AR").
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },

    // Optional: when set, this purpose only applies for one product category
    // (e.g. "COGS account for vehicles = 5110-Vehicle-COGS").
    productCategoryId: { type: 'uuid', reference: { table: 'ops_product_categories', field: 'id', onDelete: 'SET NULL' } },

    priority: { type: 'integer', default: 100, required: true },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['code', 'companyId', 'currencyCode'] },
    { columns: ['code', 'partnerId'] },
    { columns: ['code', 'productCategoryId'] },
    { columns: ['accountId'] },
  ]
}
