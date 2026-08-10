/**
 * Standard tax-return templates — KSA VAT, UAE CT, UK VAT, EU OSS,
 * India GSTR. Each declares the box structure + filing cadence +
 * authority integration. The boxes use declarative filters that the
 * engine compiles into queries against the LedgerEntry table.
 */
export default {
  model: 'acc_tax_return_templates',
  noupdate: false,
  records: [
    // ─── KSA VAT (monthly + quarterly) ─────────────────────────────
    {
      xmlid: 'tax.ksa_vat_monthly',
      code: 'ksa_vat_monthly', name: 'KSA VAT — monthly return',
      description: 'Monthly VAT-201 for taxpayers above SAR 40m revenue threshold.',
      taxKind: 'vat', countryCode: 'SA', jurisdictionCode: 'SA',
      cadence: 'monthly', filingDeadlineDays: 30,
      authorityIntegration: 'zatca_fatoora',
      authorityEndpoint: 'https://gw-apic-gov.gazt.gov.sa',
      boxes: [
        { code: 'box_1',  label: 'Sales subject to standard 15% VAT', filter: { accountTypeCodes: ['income_sales'], taxIds: ['vat_15_out'] } },
        { code: 'box_2',  label: 'Sales subject to standard 15% VAT — to GCC',           filter: { taxIds: ['vat_15_out_gcc'] } },
        { code: 'box_3',  label: 'Zero-rated exports',                                    filter: { taxIds: ['vat_0_export'] } },
        { code: 'box_4',  label: 'Zero-rated other (food/healthcare/etc.)',               filter: { taxIds: ['vat_0_other'] } },
        { code: 'box_5',  label: 'Exempt supplies',                                       filter: { taxIds: ['vat_exempt'] } },
        { code: 'box_6',  label: 'Total sales',                                           lineKind: 'subtotal', dependsOnBoxCodes: ['box_1','box_2','box_3','box_4','box_5'] },
        { code: 'box_7',  label: 'Standard-rated purchases (input)',                      filter: { accountTypeCodes: ['expense_*','asset_inventory'], taxIds: ['vat_15_in'] } },
        { code: 'box_8',  label: 'Imports — VAT on customs declarations',                 filter: { taxIds: ['vat_15_import'] } },
        { code: 'box_9',  label: 'Imports — RCM purchases (services)',                     filter: { taxIds: ['vat_15_rcm'] } },
        { code: 'box_10', label: 'Zero-rated purchases',                                  filter: { taxIds: ['vat_0_in'] } },
        { code: 'box_11', label: 'Exempt purchases',                                      filter: { taxIds: ['vat_exempt_in'] } },
        { code: 'box_12', label: 'Total purchases',                                       lineKind: 'subtotal', dependsOnBoxCodes: ['box_7','box_8','box_9','box_10','box_11'] },
        { code: 'box_13', label: 'Output tax due',                                        lineKind: 'formula', sourceFormula: { expr: 'sum(taxAmount where taxKind=out)' } },
        { code: 'box_14', label: 'Input tax recoverable',                                 lineKind: 'formula', sourceFormula: { expr: 'sum(taxAmount where taxKind=in)' } },
        { code: 'box_15', label: 'Adjustments',                                           lineKind: 'manual_entry' },
        { code: 'box_16', label: 'NET VAT due / (refund)',                                lineKind: 'total',  dependsOnBoxCodes: ['box_13','box_14','box_15'] },
      ],
      effectiveFrom: '2018-01-01', isActive: true,
    },

    {
      xmlid: 'tax.ksa_vat_quarterly',
      code: 'ksa_vat_quarterly', name: 'KSA VAT — quarterly return',
      description: 'Quarterly VAT-201 for taxpayers ≤ SAR 40m revenue.',
      taxKind: 'vat', countryCode: 'SA', jurisdictionCode: 'SA',
      cadence: 'quarterly', filingDeadlineDays: 30,
      authorityIntegration: 'zatca_fatoora',
      boxes: [
        { code: 'box_1',  label: 'Sales subject to 15% VAT',                              filter: { taxIds: ['vat_15_out'] } },
        { code: 'box_2',  label: 'Zero-rated exports',                                    filter: { taxIds: ['vat_0_export'] } },
        { code: 'box_3',  label: 'Zero-rated other',                                      filter: { taxIds: ['vat_0_other'] } },
        { code: 'box_4',  label: 'Exempt supplies',                                       filter: { taxIds: ['vat_exempt'] } },
        { code: 'box_5',  label: 'Total sales',                                           lineKind: 'subtotal', dependsOnBoxCodes: ['box_1','box_2','box_3','box_4'] },
        { code: 'box_6',  label: 'Standard-rated purchases',                              filter: { taxIds: ['vat_15_in'] } },
        { code: 'box_7',  label: 'Imports',                                               filter: { taxIds: ['vat_15_import'] } },
        { code: 'box_8',  label: 'NET VAT due / (refund)',                                lineKind: 'total' },
      ],
      effectiveFrom: '2018-01-01', isActive: true,
    },

    // ─── UAE Corporate Tax ─────────────────────────────────────────
    {
      xmlid: 'tax.uae_ct_annual',
      code: 'uae_ct_annual', name: 'UAE Corporate Tax — annual',
      description: '9% Corporate Tax (UAE law effective June 2023).',
      taxKind: 'corporate_income_tax', countryCode: 'AE', jurisdictionCode: 'AE',
      cadence: 'annual', filingDeadlineDays: 270,
      authorityIntegration: 'manual_portal',
      authorityEndpoint: 'https://eservices.tax.gov.ae',
      boxes: [
        { code: 'rev',         label: 'Taxable revenue',                                  filter: { accountTypeCodes: ['income_*'] } },
        { code: 'cogs',        label: 'COGS',                                             filter: { accountTypeCodes: ['expense_cogs'] } },
        { code: 'opex',        label: 'Operating expenses (deductible)',                  filter: { accountTypeCodes: ['expense_operating'] } },
        { code: 'depr',        label: 'Depreciation',                                     filter: { accountTypeCodes: ['expense_depreciation'] } },
        { code: 'interest',    label: 'Interest expense (subject to thin-cap)',           filter: { accountTypeCodes: ['expense_interest'] } },
        { code: 'non_deduct',  label: 'Non-deductible adjustments',                       lineKind: 'manual_entry' },
        { code: 'loss_cf',     label: 'Loss carry-forward',                               lineKind: 'manual_entry' },
        { code: 'taxable_pl',  label: 'Taxable profit',                                   lineKind: 'subtotal' },
        { code: 'qfzp_exempt', label: 'QFZP exempt income (free-zone qualifying)',        lineKind: 'manual_entry' },
        { code: 'ct_rate',     label: 'CT rate (9% above AED 375k)',                      lineKind: 'memo' },
        { code: 'ct_due',      label: 'CT due',                                           lineKind: 'total' },
      ],
      effectiveFrom: '2023-06-01', isActive: true,
    },

    // ─── UK VAT ────────────────────────────────────────────────────
    {
      xmlid: 'tax.uk_vat_100',
      code: 'uk_vat_100', name: 'UK VAT-100 (MTD)',
      description: 'HMRC quarterly VAT return via Making Tax Digital.',
      taxKind: 'vat', countryCode: 'GB', jurisdictionCode: 'GB',
      cadence: 'quarterly', filingDeadlineDays: 38,
      authorityIntegration: 'uk_mtd',
      authorityEndpoint: 'https://api.service.hmrc.gov.uk',
      boxes: [
        { code: 'box_1', label: 'VAT due on sales and other outputs',                     filter: { taxIds: ['vat_20_out','vat_5_out'] } },
        { code: 'box_2', label: 'VAT due on EC acquisitions',                             filter: { taxIds: ['vat_acq'] } },
        { code: 'box_3', label: 'Total VAT due',                                          lineKind: 'subtotal', dependsOnBoxCodes: ['box_1','box_2'] },
        { code: 'box_4', label: 'VAT reclaimed on purchases',                             filter: { taxIds: ['vat_20_in','vat_5_in'] } },
        { code: 'box_5', label: 'Net VAT due / refund',                                   lineKind: 'total',     dependsOnBoxCodes: ['box_3','box_4'] },
        { code: 'box_6', label: 'Total value of sales (ex-VAT)',                          filter: { accountTypeCodes: ['income_*'] } },
        { code: 'box_7', label: 'Total value of purchases (ex-VAT)',                      filter: { accountTypeCodes: ['expense_*'] } },
        { code: 'box_8', label: 'Total value of EC supplies of goods (ex-VAT)',           filter: { taxIds: ['ec_supply'] } },
        { code: 'box_9', label: 'Total value of EC acquisitions of goods (ex-VAT)',       filter: { taxIds: ['ec_acq'] } },
      ],
      effectiveFrom: '2019-04-01', isActive: true,
    },

    // ─── EU One-Stop-Shop ──────────────────────────────────────────
    {
      xmlid: 'tax.eu_oss',
      code: 'eu_oss_quarterly', name: 'EU One-Stop Shop (OSS)',
      description: 'Cross-border B2C VAT for digital + low-value goods.',
      taxKind: 'vat', countryCode: 'EU', cadence: 'quarterly', filingDeadlineDays: 30,
      authorityIntegration: 'eu_oss',
      boxes: [
        { code: 'oss_country', label: 'Per-country breakdown', lineKind: 'filter_sum', filter: { taxIds: ['oss_*'] } },
        { code: 'oss_total',   label: 'Total VAT due',         lineKind: 'total' },
      ],
      effectiveFrom: '2021-07-01', isActive: true,
    },

    // ─── India GSTR-3B ─────────────────────────────────────────────
    {
      xmlid: 'tax.in_gstr3b',
      code: 'in_gstr3b', name: 'India GSTR-3B',
      description: 'Monthly summary return for India GST.',
      taxKind: 'gst', countryCode: 'IN', cadence: 'monthly', filingDeadlineDays: 20,
      authorityIntegration: 'india_gstn',
      authorityEndpoint: 'https://api.gst.gov.in',
      boxes: [
        { code: '3.1a', label: 'Outward taxable supplies (other than zero-rated)', filter: { taxIds: ['gst_out'] } },
        { code: '3.1b', label: 'Outward taxable supplies (zero-rated)',           filter: { taxIds: ['gst_zero'] } },
        { code: '3.1c', label: 'Other outward supplies (nil-rated, exempt)',      filter: { taxIds: ['gst_exempt'] } },
        { code: '3.1d', label: 'Inward supplies (RCM)',                           filter: { taxIds: ['gst_rcm'] } },
        { code: '4a',   label: 'ITC available — imports of goods',                filter: { taxIds: ['gst_imp_goods'] } },
        { code: '4b',   label: 'ITC available — imports of services',             filter: { taxIds: ['gst_imp_svc'] } },
        { code: '5',    label: 'Values of exempt, nil-rated and non-GST inward',  filter: { taxIds: ['gst_exempt_in'] } },
        { code: '6.1',  label: 'Tax payable',                                     lineKind: 'subtotal' },
        { code: 'final',label: 'Net tax payable',                                  lineKind: 'total' },
      ],
      effectiveFrom: '2017-07-01', isActive: true,
    },

    // ─── Withholding (KSA, UAE, EG) ────────────────────────────────
    {
      xmlid: 'tax.ksa_wht_monthly',
      code: 'ksa_wht_monthly', name: 'KSA Withholding — monthly',
      description: 'Monthly WHT return on payments to non-residents.',
      taxKind: 'withholding', countryCode: 'SA', cadence: 'monthly', filingDeadlineDays: 10,
      authorityIntegration: 'zatca_fatoora',
      boxes: [
        { code: 'wht_5',  label: 'Royalties / services 5%', filter: { taxIds: ['wht_5'] } },
        { code: 'wht_15', label: 'Management fees 15%',     filter: { taxIds: ['wht_15'] } },
        { code: 'wht_20', label: 'Dividends 20%',           filter: { taxIds: ['wht_20'] } },
        { code: 'wht_total', label: 'Total WHT due',        lineKind: 'total' },
      ],
      effectiveFrom: '2018-01-01', isActive: true,
    },
  ],
}
