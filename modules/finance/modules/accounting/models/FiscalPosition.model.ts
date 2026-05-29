import { BaseModel, Model } from '@buildlish/core'

/**
 * Fiscal Position — context-aware tax mapping.
 *
 * Same product, different customers, different tax treatment:
 *   - US-domestic customer        → US sales tax 7.25%
 *   - EU intra-community customer → 0% with reverse-charge
 *   - Export outside EU           → 0% zero-rated
 *   - GCC member state            → 0% zero-rated (with VAT IDs)
 *
 * A FiscalPosition holds an array of tax mappings: when a product
 * normally has tax X, swap it for tax Y under this position.
 *
 * Auto-detection: `matchCountryCodes` + `matchPartnerVatRequired`
 * lets the system pick the right position based on the shipping
 * country / VAT registration status — no manual selection needed.
 */
@Model({
  tableName: 'acc_fiscal_positions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FiscalPosition extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Tax substitution rules — array of { fromTaxId, toTaxIds }
    // toTaxIds is an array so a single tax can map to a group
    // (e.g. domestic 15% → [export 0%, refund tracker 0%]).
    taxMap: { type: 'jsonb' },

    // Account substitution rules — { fromAccountId, toAccountId }[].
    // Often unused (purposes handle this better); kept for Odoo parity.
    accountMap: { type: 'jsonb' },

    // ── Auto-detection ─────────────────────────────────────────────
    // Apply this position automatically when the partner's country
    // matches one of these. ["EU"] is a special pseudo-code expanded
    // by the engine into the EU member list.
    matchCountryCodes: { type: 'jsonb' },

    // Apply only when partner has a valid VAT number registered
    matchPartnerVatRequired: { type: 'boolean', default: false },

    // Apply only for foreign partners (different country from company)
    matchForeignOnly: { type: 'boolean', default: false },

    // Higher priority wins when multiple positions match
    priority: { type: 'integer', default: 100 },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['companyId'] },
    { columns: ['isActive', 'priority'] },
  ]
}
