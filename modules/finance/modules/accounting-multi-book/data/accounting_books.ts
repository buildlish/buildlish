/**
 * Seed accounting books — every company gets at minimum a primary
 * IFRS book; tenants enable secondary books as needed.
 */
export default {
  model: 'acc_accounting_books',
  noupdate: false,
  records: [
    { xmlid: 'book.primary_ifrs',     code: 'primary_ifrs',     name: 'Primary IFRS',             description: 'Statutory IFRS book — the source of truth for external reporting.',         bookKind: 'primary',         standardsBasis: 'ifrs',           presentationCurrencyCode: 'SAR', isPrimary: true,  isStatutory: true,  cashOrAccrual: 'accrual', state: 'active' },
    { xmlid: 'book.secondary_usgaap', code: 'secondary_usgaap', name: 'US GAAP secondary',        description: 'Parallel US GAAP book for SEC reporters / US parent reporting.',           bookKind: 'secondary_gaap',  standardsBasis: 'us_gaap',        presentationCurrencyCode: 'USD',                  isStatutory: false, cashOrAccrual: 'accrual', state: 'draft' },
    { xmlid: 'book.tax_zatca',        code: 'tax_zatca',        name: 'KSA tax book (ZATCA)',     description: 'Tax-jurisdiction book aligned with ZATCA. Picks up different timing for some items.', bookKind: 'tax_book',     standardsBasis: 'tax_jurisdiction', presentationCurrencyCode: 'SAR',                isStatutory: true,  cashOrAccrual: 'accrual', state: 'draft' },
    { xmlid: 'book.management',       code: 'management',       name: 'Management book',          description: 'Internal MIS — adjusts for one-offs, allocates HQ costs, no tax/IFRS rules.', bookKind: 'management',      standardsBasis: 'managerial',     presentationCurrencyCode: 'SAR',                  isStatutory: false, cashOrAccrual: 'accrual', state: 'draft' },
    { xmlid: 'book.cash_basis',       code: 'cash_basis',       name: 'Cash-basis (SMB)',         description: 'Cash-basis view for owner-managed reporting.',                              bookKind: 'shadow',          standardsBasis: 'cash_basis',     presentationCurrencyCode: 'SAR',                  isStatutory: false, cashOrAccrual: 'cash',     state: 'draft' },
  ],
}
