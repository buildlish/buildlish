import { BaseModel, Model } from '@buildlish/core'

/**
 * TaxReturnTemplate — the *form* for a specific tax in a specific
 * jurisdiction: KSA VAT, UAE CT, India GSTR-3B, UK VAT-100, EU OSS.
 * The template declares each box ("Net sales 5%", "Output VAT 5%",
 * "Net imports", …) and the LedgerEntry filter that fills it.
 */
@Model({
  tableName: 'acc_tax_return_templates',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class TaxReturnTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },         // 'ksa_vat_quarterly'
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    taxKind: {
      type: 'enum',
      enumName: 'acc_tax_return_kind_enum',
      enum: ['vat', 'gst', 'corporate_income_tax', 'withholding', 'sales_tax', 'excise', 'customs_duty', 'transfer_pricing', 'environmental', 'digital_services', 'zakat'],
      required: true,
    },

    countryCode: { type: 'string', length: 2, required: true },
    jurisdictionCode: { type: 'string', length: 20 },                            // state / province (e.g. 'CA' for California)

    cadence: {
      type: 'enum',
      enumName: 'acc_tax_return_cadence_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'on_event'],
      required: true,
      default: 'quarterly',
    },
    filingDeadlineDays: { type: 'integer' },                                     // days after period end

    // ─── Box definitions ────────────────────────────────────────────
    boxes: { type: 'jsonb', required: true },
    /**
     * [{
     *   code: 'box_1', label: 'Total sales 15%',
     *   filter: { accountCodes: ['4*'], taxIds: ['vat_15_out'] },
     *   sign: 'positive' | 'negative',
     *   roundingMode: 'half_up' | 'banker'
     * }, ...]
     */

    summaryFormulas: { type: 'jsonb' },                                          // [{outputBoxCode, formula, depends:['box_1','box_2']}]

    authorityIntegration: {
      type: 'enum',
      enumName: 'acc_tax_return_authority_enum',
      enum: ['none', 'zatca_fatoora', 'uk_mtd', 'india_gstn', 'eu_oss', 'eta_egypt', 'mexico_sat', 'manual_portal'],
      default: 'none',
    },
    authorityEndpoint: { type: 'string', length: 500 },

    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
    isActive: { type: 'boolean', default: true, required: true },

    documentationUrl: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['countryCode', 'taxKind', 'isActive'] },
    { columns: ['authorityIntegration'] },
  ]
}
