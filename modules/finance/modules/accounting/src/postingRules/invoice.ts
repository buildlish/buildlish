import type { PostingRule, JournalEntrySpec, JournalLineSpec } from '../types'

/**
 * Invoice / Bill / Credit / Debit note posting — purpose-driven.
 *
 * One rule covers all six documentTypes. Sign + journal + purposes
 * pivot off `documentType`:
 *
 *   sales_invoice  → Dr ar / Cr sales_revenue / Cr output_tax        (SAL journal)
 *   credit_note    → reverse of sales_invoice                         (SAL)
 *   debit_note     → same as sales_invoice                            (SAL)
 *   vendor_bill    → Dr inventory|expense_* / Dr input_tax / Cr ap   (PUR)
 *   vendor_credit  → reverse of vendor_bill                           (PUR)
 *   vendor_debit   → same as vendor_bill                              (PUR)
 *
 * Per-line `accountPurpose` (or `accountId`) wins over the inferred
 * defaults — so a service line can post to service_revenue while a
 * product line on the same invoice posts to sales_revenue.
 */

interface InvoicePayload {
  id: string
  name?: string
  documentType: string
  state?: string
  partnerId?: string
  currencyCode?: string
  invoiceDate?: string
  accountingDate?: string
  untaxedAmount?: number | string
  taxAmount?: number | string
  totalAmount?: number | string
  withholdingAmount?: number | string
  campaignId?: string
  projectId?: string
  departmentId?: string
  branchId?: string
  lines?: Array<{
    id?: string
    accountPurpose?: string
    accountId?: string
    variantId?: string
    productCategoryId?: string
    untaxedAmount?: number | string
    taxAmount?: number | string
    projectId?: string
    departmentId?: string
    campaignId?: string
    analyticAccountId?: string
  }>
}

const PARTY_SIDE: Record<string, 'customer' | 'vendor'> = {
  sales_invoice: 'customer',
  credit_note: 'customer',
  debit_note: 'customer',
  vendor_bill: 'vendor',
  vendor_credit: 'vendor',
  vendor_debit: 'vendor',
}

const JOURNAL_BY_TYPE: Record<string, string> = {
  sales_invoice: 'SAL',
  credit_note: 'SAL',
  debit_note: 'SAL',
  vendor_bill: 'PUR',
  vendor_credit: 'PUR',
  vendor_debit: 'PUR',
}

const IS_REVERSAL: Record<string, boolean> = {
  credit_note: true,
  vendor_credit: true,
}

function defaultLinePurpose(documentType: string): string {
  const side = PARTY_SIDE[documentType]
  if (side === 'customer') return 'sales_revenue'
  return 'inventory'                                                  // vendor side defaults to inventory; rules override per line
}

function partyPurpose(documentType: string): string {
  return PARTY_SIDE[documentType] === 'customer' ? 'ar' : 'ap'
}

function taxPurpose(documentType: string): string {
  return PARTY_SIDE[documentType] === 'customer' ? 'output_tax' : 'input_tax'
}

export const invoicePostedRule: PostingRule = {
  code: 'invoice.posted',
  description: 'Invoice/Bill posted → Dr party-account / Cr (or Dr) revenue/expense / +/- tax',
  events: ['acc_invoices:created', 'acc_invoices:updated', 'invoice:posted'],
  priority: 100,

  matches: (inv: InvoicePayload, ctx) => {
    if (ctx.event === 'invoice:posted') return true
    return inv?.state === 'open'
  },

  build: async (inv: InvoicePayload): Promise<JournalEntrySpec[]> => {
    if (!inv?.id || !inv.documentType) return []
    const total = Number(inv.totalAmount || 0)
    const untaxed = Number(inv.untaxedAmount || 0)
    const tax = Number(inv.taxAmount || 0)
    const withholding = Number(inv.withholdingAmount || 0)
    if (total === 0 && untaxed === 0) return []

    const reversal = !!IS_REVERSAL[inv.documentType]
    const isCustomerSide = PARTY_SIDE[inv.documentType] === 'customer'

    const lines: JournalLineSpec[] = []

    // Party account (AR for customer side, AP for vendor side).
    //   Customer invoice → Dr AR; credit note → Cr AR.
    //   Vendor bill      → Cr AP; vendor credit → Dr AP.
    const partyAmount = total
    const partyDebit = isCustomerSide ? !reversal : reversal
    lines.push({
      accountPurpose: partyPurpose(inv.documentType),
      description: `${isCustomerSide ? 'A/R' : 'A/P'} — ${inv.name || inv.id}`,
      debit: partyDebit ? partyAmount : 0,
      credit: partyDebit ? 0 : partyAmount,
      partnerId: inv.partnerId,
    })

    // Revenue / Expense — one line per invoice line, with per-line overrides + analytic dims
    const fallbackPurpose = defaultLinePurpose(inv.documentType)
    const sourceLines = inv.lines && inv.lines.length > 0
      ? inv.lines
      : [{ untaxedAmount: untaxed }]

    for (const ln of sourceLines) {
      const amt = Number(ln.untaxedAmount || 0)
      if (amt === 0) continue
      // Customer side: revenue is credited (debited on reversal).
      // Vendor side: expense/inventory is debited (credited on reversal).
      const linePurpose = ln.accountPurpose || fallbackPurpose
      const credit = isCustomerSide ? !reversal : reversal
      lines.push({
        accountId: ln.accountId,
        accountPurpose: ln.accountId ? undefined : linePurpose,
        description: `${isCustomerSide ? 'Revenue' : 'Expense'} — line ${ln.id || ''}`,
        debit: credit ? 0 : amt,
        credit: credit ? amt : 0,
        partnerId: inv.partnerId,
        productVariantId: ln.variantId,
        productCategoryId: ln.productCategoryId,
        projectId: ln.projectId || inv.projectId,
        departmentId: ln.departmentId || inv.departmentId,
        campaignId: ln.campaignId || inv.campaignId,
        analyticAccountId: ln.analyticAccountId,
      })
    }

    // Tax — single rollup line (per-line tax detail is on InvoiceLine.taxBreakdown)
    if (tax > 0) {
      const credit = isCustomerSide ? !reversal : reversal
      lines.push({
        accountPurpose: taxPurpose(inv.documentType),
        description: `${isCustomerSide ? 'Output' : 'Input'} tax`,
        debit: credit ? 0 : tax,
        credit: credit ? tax : 0,
        partnerId: inv.partnerId,
      })
    }

    // Withholding — applies on the vendor side (we withhold from vendor payment)
    if (withholding > 0 && !isCustomerSide) {
      // Reduce the AP credit by the withholding and credit it to wht payable instead.
      // Net AP = total - withholding; WHT Payable = withholding.
      // We adjust the existing AP line and add a WHT line.
      const apLine = lines[0]                                           // AP is first line in vendor flow
      if (apLine) {
        const apCredit = Number(apLine.credit || 0)
        apLine.credit = apCredit - withholding
      }
      lines.push({
        accountPurpose: 'tax_withholding',
        description: 'Withholding tax',
        credit: withholding,
        partnerId: inv.partnerId,
      })
    }

    return [{
      journalCode: JOURNAL_BY_TYPE[inv.documentType] || 'GEN',
      entryDate: inv.accountingDate || inv.invoiceDate,
      narration: `${inv.documentType.replace(/_/g, ' ')} — ${inv.name || inv.id}`,
      reference: inv.name || inv.id,
      currencyCode: inv.currencyCode,
      sourceModel: 'acc_invoices',
      sourceRecordId: inv.id,
      lines,
    }]
  },
}

export const invoiceRules: PostingRule[] = [invoicePostedRule]
