import type { ChartTemplate } from './types'

/**
 * Saudi Arabia — SOCPA-aligned chart with ZATCA VAT (15%) ready.
 *
 *   Aligned with IFRS (mandatory for listed companies, encouraged for
 *   private). VAT codes match ZATCA's e-invoicing requirements:
 *   standard 15%, zero-rated 0%, exempt, out-of-scope, and reverse-charge.
 */
export const ksaSocpaChart: ChartTemplate = {
  code: 'ksa_socpa',
  name: 'Saudi Arabia (SOCPA / IFRS — ZATCA VAT)',
  country: 'SA',
  currency: 'SAR',
  description: 'SOCPA-aligned chart for Saudi Arabia with ZATCA VAT 15% structure.',

  accounts: [
    // ── 1xxx ASSETS ──────────────────────────────────────────────
    { code: '1000', name: 'الأصول | Assets',                       typeCode: 'asset_current',     isGroup: true },
    { code: '1010', name: 'النقدية في الصندوق | Petty Cash',       typeCode: 'asset_cash',        parentCode: '1000' },
    { code: '1020', name: 'البنك التشغيلي SAR | Operating Bank',   typeCode: 'asset_bank',        parentCode: '1000' },
    { code: '1030', name: 'حساب التوفير | Savings',                typeCode: 'asset_bank',        parentCode: '1000' },
    { code: '1040', name: 'حساب الرواتب | Payroll Bank',           typeCode: 'asset_bank',        parentCode: '1000' },
    { code: '1099', name: 'حساب البنك المعلق | Bank Suspense',     typeCode: 'asset_current',     parentCode: '1000' },
    { code: '1200', name: 'العملاء | Accounts Receivable',         typeCode: 'asset_receivable',  parentCode: '1000', reconcile: true },
    { code: '1210', name: 'مخصص الديون المشكوك فيها | Doubtful AR', typeCode: 'asset_receivable', parentCode: '1000' },
    { code: '1300', name: 'المخزون | Inventory',                   typeCode: 'asset_inventory',   parentCode: '1000' },
    { code: '1310', name: 'مخزون في الطريق | Inventory In Transit', typeCode: 'asset_inventory',  parentCode: '1000' },
    { code: '1400', name: 'مصاريف مدفوعة مقدما | Prepaid Expenses', typeCode: 'asset_prepayment', parentCode: '1000' },
    { code: '1450', name: 'ضريبة المدخلات | Input VAT',            typeCode: 'asset_tax_recvbl',  parentCode: '1000' },
    { code: '1500', name: 'دفعات للموردين | Vendor Advances',      typeCode: 'asset_current',     parentCode: '1000', reconcile: true },
    { code: '1600', name: 'الأصول الثابتة | Fixed Assets',         typeCode: 'asset_fixed',       isGroup: true },
    { code: '1610', name: 'الأراضي | Land',                        typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1620', name: 'المباني | Buildings',                   typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1625', name: 'مجمع إهلاك المباني | Buildings Accum. Depreciation', typeCode: 'asset_depreciation', parentCode: '1600' },
    { code: '1630', name: 'المعدات | Equipment',                   typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1635', name: 'مجمع إهلاك المعدات | Equipment Accum. Depreciation', typeCode: 'asset_depreciation', parentCode: '1600' },
    { code: '1640', name: 'المركبات | Vehicles',                   typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1645', name: 'مجمع إهلاك المركبات | Vehicles Accum. Depreciation', typeCode: 'asset_depreciation', parentCode: '1600' },
    { code: '1700', name: 'الأصول غير الملموسة | Intangibles',     typeCode: 'asset_intangible',  parentCode: '1000' },

    // ── 2xxx LIABILITIES ────────────────────────────────────────
    { code: '2000', name: 'الالتزامات | Liabilities',              typeCode: 'liability_current', isGroup: true },
    { code: '2100', name: 'الموردون | Accounts Payable',           typeCode: 'liability_payable', parentCode: '2000', reconcile: true },
    { code: '2150', name: 'البضاعة المستلمة غير المفوترة | GR/IR', typeCode: 'liability_gr_ir',   parentCode: '2000' },
    { code: '2160', name: 'دفعات مقدمة من العملاء | Customer Advances', typeCode: 'liability_deferred', parentCode: '2000', reconcile: true },
    { code: '2200', name: 'ضريبة المخرجات | Output VAT Payable',   typeCode: 'liability_tax',     parentCode: '2000' },
    { code: '2210', name: 'صافي ضريبة القيمة المضافة | Net VAT',   typeCode: 'liability_tax',     parentCode: '2000' },
    { code: '2300', name: 'الالتزامات المتعلقة بالموظفين | Payroll Liabilities', typeCode: 'liability_payroll', isGroup: true },
    { code: '2310', name: 'الرواتب المستحقة | Wages Payable',      typeCode: 'liability_payroll', parentCode: '2300' },
    { code: '2320', name: 'التأمينات الاجتماعية (GOSI) | GOSI Payable', typeCode: 'liability_payroll', parentCode: '2300' },
    { code: '2330', name: 'مكافأة نهاية الخدمة | End of Service Benefit', typeCode: 'liability_long_term', parentCode: '2000' },
    { code: '2400', name: 'مصاريف مستحقة | Accrued Liabilities',   typeCode: 'liability_accrued', parentCode: '2000' },
    { code: '2500', name: 'إيرادات مؤجلة | Deferred Revenue',      typeCode: 'liability_deferred', parentCode: '2000' },
    { code: '2700', name: 'القروض طويلة الأجل | Long-Term Loans',  typeCode: 'liability_loans',   parentCode: '2000' },
    { code: '2800', name: 'الزكاة المستحقة | Zakat Payable',       typeCode: 'liability_tax',     parentCode: '2000' },
    { code: '2810', name: 'ضريبة الدخل المستحقة | Income Tax Payable', typeCode: 'liability_tax', parentCode: '2000' },

    // ── 3xxx EQUITY ─────────────────────────────────────────────
    { code: '3000', name: 'حقوق الملكية | Equity',                 typeCode: 'equity_capital',    isGroup: true },
    { code: '3010', name: 'رأس المال | Share Capital',             typeCode: 'equity_capital',    parentCode: '3000' },
    { code: '3020', name: 'علاوة الإصدار | Share Premium',         typeCode: 'equity_capital',    parentCode: '3000' },
    { code: '3100', name: 'الأرباح المحتجزة | Retained Earnings',  typeCode: 'equity_retained',   parentCode: '3000' },
    { code: '3200', name: 'أرباح العام الحالي | Current Year Earnings', typeCode: 'equity_current', parentCode: '3000' },
    { code: '3300', name: 'الاحتياطي النظامي | Statutory Reserve', typeCode: 'equity_other',      parentCode: '3000' },

    // ── 4xxx REVENUE ────────────────────────────────────────────
    { code: '4000', name: 'الإيرادات | Revenue',                   typeCode: 'income_sales',      isGroup: true },
    { code: '4010', name: 'مبيعات المنتجات | Product Sales',       typeCode: 'income_sales',      parentCode: '4000' },
    { code: '4020', name: 'إيرادات الخدمات | Service Revenue',     typeCode: 'income_service',    parentCode: '4000' },
    { code: '4030', name: 'إيرادات الاشتراكات | Subscription Revenue', typeCode: 'income_service', parentCode: '4000' },
    { code: '4040', name: 'إيرادات الشحن | Shipping Revenue',      typeCode: 'income_other',      parentCode: '4000' },
    { code: '4090', name: 'خصومات المبيعات | Sales Discounts',     typeCode: 'income_sales',      parentCode: '4000' },
    { code: '4095', name: 'مرتجعات المبيعات | Sales Returns',      typeCode: 'income_sales',      parentCode: '4000' },

    // ── 5xxx COGS ───────────────────────────────────────────────
    { code: '5000', name: 'تكلفة المبيعات | Cost of Sales',        typeCode: 'expense_cogs',      isGroup: true },
    { code: '5100', name: 'تكلفة البضاعة المباعة | COGS',          typeCode: 'expense_cogs',      parentCode: '5000' },
    { code: '5110', name: 'مصاريف الشحن الوارد | Inbound Freight', typeCode: 'expense_cogs',      parentCode: '5000' },
    { code: '5120', name: 'الرسوم الجمركية | Customs Duty',        typeCode: 'expense_cogs',      parentCode: '5000' },
    { code: '5190', name: 'فاقد المخزون | Inventory Shrinkage',    typeCode: 'expense_inv_loss',  parentCode: '5000' },
    { code: '5195', name: 'فروق أسعار الشراء | Purchase Price Variance', typeCode: 'expense_cogs', parentCode: '5000' },

    // ── 6xxx OPERATING EXPENSES ─────────────────────────────────
    { code: '6000', name: 'المصاريف التشغيلية | Operating Expenses', typeCode: 'expense_other',   isGroup: true },
    { code: '6010', name: 'الرواتب والأجور | Wages & Salaries',    typeCode: 'expense_payroll',   parentCode: '6000' },
    { code: '6020', name: 'مزايا الموظفين | Employee Benefits',    typeCode: 'expense_payroll',   parentCode: '6000' },
    { code: '6030', name: 'GOSI صاحب العمل | Employer GOSI',       typeCode: 'expense_payroll',   parentCode: '6000' },
    { code: '6040', name: 'مكافأة نهاية الخدمة | EOS Provision',   typeCode: 'expense_payroll',   parentCode: '6000' },
    { code: '6100', name: 'الإيجار | Rent Expense',                typeCode: 'expense_rent',      parentCode: '6000' },
    { code: '6110', name: 'الكهرباء والماء | Utilities',           typeCode: 'expense_utilities', parentCode: '6000' },
    { code: '6120', name: 'الاتصالات | Telecom',                   typeCode: 'expense_utilities', parentCode: '6000' },
    { code: '6200', name: 'التسويق والإعلان | Marketing',          typeCode: 'expense_marketing', parentCode: '6000' },
    { code: '6210', name: 'السفر والإقامة | Travel',               typeCode: 'expense_travel',    parentCode: '6000' },
    { code: '6300', name: 'القرطاسية | Office Supplies',           typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6310', name: 'البرامج والاشتراكات | Software',        typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6400', name: 'الخدمات المهنية | Professional Services', typeCode: 'expense_prof',    parentCode: '6000' },
    { code: '6500', name: 'التأمين | Insurance',                   typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6510', name: 'الصيانة | Repairs & Maintenance',       typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6600', name: 'الرسوم البنكية | Bank Fees',            typeCode: 'expense_bank_fees', parentCode: '6000' },
    { code: '6700', name: 'الإهلاك | Depreciation',                typeCode: 'expense_depreciation', parentCode: '6000' },
    { code: '6900', name: 'مصاريف أخرى | Other Expenses',          typeCode: 'expense_other',     parentCode: '6000' },

    // ── 7xxx OTHER INCOME / EXPENSE ─────────────────────────────
    { code: '7000', name: 'إيرادات/مصاريف أخرى | Other I/E',       typeCode: 'income_other',      isGroup: true },
    { code: '7010', name: 'إيرادات الفوائد | Interest Income',     typeCode: 'income_interest',   parentCode: '7000' },
    { code: '7100', name: 'مصاريف الفوائد | Interest Expense',     typeCode: 'expense_interest',  parentCode: '7000' },
    { code: '7200', name: 'أرباح الصرف المحققة | FX Gain',         typeCode: 'income_fx_gain',    parentCode: '7000' },
    { code: '7210', name: 'خسائر الصرف المحققة | FX Loss',         typeCode: 'expense_fx_loss',   parentCode: '7000' },
    { code: '7220', name: 'أرباح الصرف غير المحققة | Unrealised FX Gain', typeCode: 'income_fx_gain', parentCode: '7000' },
    { code: '7230', name: 'خسائر الصرف غير المحققة | Unrealised FX Loss', typeCode: 'expense_fx_loss', parentCode: '7000' },
    { code: '7900', name: 'الديون المعدومة | Bad Debt Expense',    typeCode: 'expense_other',     parentCode: '7000' },

    // ── 8xxx ZAKAT / TAX ────────────────────────────────────────
    { code: '8000', name: 'مصروف الزكاة | Zakat Expense',          typeCode: 'expense_tax',       parentCode: '7000' },
    { code: '8010', name: 'مصروف ضريبة الدخل | Income Tax Expense', typeCode: 'expense_tax',      parentCode: '7000' },

    // ── 9xxx ROUNDING / MEMO ────────────────────────────────────
    { code: '9100', name: 'فروق التقريب — ربح | Rounding Gain',    typeCode: 'income_other',      parentCode: '7000' },
    { code: '9110', name: 'فروق التقريب — خسارة | Rounding Loss',  typeCode: 'expense_other',     parentCode: '6000' },
  ],

  purposes: {
    ar: '1200', ar_advances: '2160', ar_writeoff: '7900', ap: '2100', ap_advances: '1500', gr_ir: '2150',
    cash: '1010', bank: '1020', bank_savings: '1030', bank_payroll: '1040', suspense: '1099',
    inventory: '1300', inventory_in_transit: '1310', inventory_loss: '5190',
    cogs: '5100', cogs_freight: '5110', cogs_duty: '5120', purchase_pricediff: '5195',
    sales_revenue: '4010', service_revenue: '4020', subscription_revenue: '4030',
    other_revenue: '4040', shipping_revenue: '4040', sales_discount: '4090', sales_returns: '4095',
    output_tax: '2200', input_tax: '1450', tax_payable: '2810', tax_expense: '8010',
    fx_gain: '7200', fx_loss: '7210', fx_unrealised_gain: '7220', fx_unrealised_loss: '7230',
    payroll_wages: '6010', payroll_benefits: '6020', payroll_tax_employer: '6030',
    payroll_payable: '2310', payroll_tax_payable: '2320',
    fixed_assets: '1600', accum_depreciation: '1625', depreciation_expense: '6700', intangibles: '1700',
    expense_rent: '6100', expense_utilities: '6110', expense_telecom: '6120',
    expense_marketing: '6200', expense_travel: '6210', expense_office: '6300',
    expense_software: '6310', expense_professional: '6400', expense_insurance: '6500',
    expense_repairs: '6510', expense_bank_fees: '6600', expense_interest: '7100', expense_other: '6900',
    income_interest: '7010', equity_capital: '3010', equity_retained: '3100',
    rounding_gain: '9100', rounding_loss: '9110',
  },

  journals: [
    { code: 'SAL', name: 'Sales / المبيعات',     type: 'sale',     sequencePrefix: 'SAL/', defaultCreditPurpose: 'sales_revenue', defaultDebitPurpose: 'ar' },
    { code: 'PUR', name: 'Purchase / المشتريات', type: 'purchase', sequencePrefix: 'PUR/', defaultDebitPurpose: 'inventory', defaultCreditPurpose: 'ap' },
    { code: 'BNK', name: 'Bank — SAR',           type: 'bank',     sequencePrefix: 'BNK/', currencyCode: 'SAR' },
    { code: 'CSH', name: 'Cash / النقدية',        type: 'cash',    sequencePrefix: 'CSH/', currencyCode: 'SAR' },
    { code: 'STK', name: 'Stock / المخزون',      type: 'stock',    sequencePrefix: 'STK/', defaultDebitPurpose: 'cogs', defaultCreditPurpose: 'inventory' },
    { code: 'GEN', name: 'General / عام',         type: 'general', sequencePrefix: 'GEN/' },
    { code: 'OPN', name: 'Opening / الافتتاح',    type: 'opening', sequencePrefix: 'OPN/' },
    { code: 'TAX', name: 'VAT / ضريبة',           type: 'tax',     sequencePrefix: 'TAX/' },
  ],

  taxes: [
    // ZATCA-aligned VAT codes
    { code: 'ksa_vat_15',          name: 'VAT 15% — Standard',         typeUse: 'sale',     computation: 'percent_of_price', amount: 15, countryCode: 'SA', taxAccountPurpose: 'output_tax', sequence: 10 },
    { code: 'ksa_vat_15_incl',     name: 'VAT 15% — Tax Inclusive',    typeUse: 'sale',     computation: 'percent_of_price_tax_incl', amount: 15, countryCode: 'SA', taxAccountPurpose: 'output_tax', sequence: 15 },
    { code: 'ksa_vat_0',           name: 'VAT 0% — Zero-Rated Export', typeUse: 'sale',     computation: 'percent_of_price', amount: 0,  countryCode: 'SA', taxAccountPurpose: 'output_tax', sequence: 20 },
    { code: 'ksa_vat_exempt',      name: 'VAT Exempt',                 typeUse: 'sale',     computation: 'percent_of_price', amount: 0,  countryCode: 'SA', taxAccountPurpose: 'output_tax', sequence: 30 },
    { code: 'ksa_vat_out_of_scope', name: 'Out of Scope (Non-taxable)', typeUse: 'sale',    computation: 'percent_of_price', amount: 0,  countryCode: 'SA', taxAccountPurpose: 'output_tax', sequence: 40 },
    { code: 'ksa_vat_15_purchase', name: 'Input VAT 15%',              typeUse: 'purchase', computation: 'percent_of_price', amount: 15, countryCode: 'SA', taxAccountPurpose: 'input_tax', sequence: 50 },
    { code: 'ksa_vat_rcm',         name: 'VAT Reverse Charge (Imports 15%)', typeUse: 'purchase', computation: 'percent_of_price', amount: 15, countryCode: 'SA', taxAccountPurpose: 'input_tax', sequence: 60 },
  ],

  fiscalYear: { startMonth: 1, periodLength: 'monthly' },
}
