/**
 * Accounting target mappings — extracted Document fields flow into the
 * accounting ledger without per-PDF code:
 *
 *   1. invoice_pdf      → acc_invoices    (header + line items via childMaps)
 *   2. bank_statement   → acc_bank_statements (header + bank_statement_lines)
 *
 * Both stage proposals (`requireApproval=true`) — anything that posts to
 * the GL must be reviewed first. Flip to false for tenants that want
 * fully-automated AP intake (still gated on validation_passed).
 *
 * Field keys match what Reducto's seeded configs emit
 * (`reducto.invoice_extract`, `reducto.bank_statement_extract`).
 */
export default {
  model: 'doc_target_mappings',
  noupdate: false,
  records: [
    {
      xmlid: 'accounting.tm_invoice_pdf_to_acc_invoices',
      code: 'invoice_pdf_to_acc_invoices',
      name: 'Vendor invoice → acc_invoices',
      description: 'Promotes a parsed vendor invoice PDF into an acc_invoices row + acc_invoice_lines. Stages for AP review before posting.',
      documentTypeId: 'ref:accounting.doc_type_invoice_pdf',
      documentTypeCode: 'invoice_pdf',
      targetModel: 'acc_invoices',
      targetLabel: 'Vendor bill',
      mode: 'create_or_update',
      trigger: 'on_extraction',
      linkStrategy: 'attachment',
      attachmentFilter: { relationKind: 'invoice_pdf', preferPrimary: true },
      columnMap: [
        { targetColumn: 'name',          fieldKey: 'invoice_number', required: true },
        { targetColumn: 'reference',     fieldKey: 'purchase_order' },
        { targetColumn: 'invoiceDate',   fieldKey: 'invoice_date',  transform: 'as_iso_date', required: true },
        { targetColumn: 'dueDate',       fieldKey: 'due_date',      transform: 'as_iso_date' },
        { targetColumn: 'currencyCode',  fieldKey: 'currency',      transform: 'upper' },
        { targetColumn: 'untaxedAmount', fieldKey: 'subtotal',      transform: 'as_decimal' },
        { targetColumn: 'taxAmount',     fieldKey: 'tax_amount',    transform: 'as_decimal' },
        { targetColumn: 'totalAmount',   fieldKey: 'total_amount',  transform: 'as_decimal' },
        { targetColumn: 'documentType',  constant: 'vendor_bill' },
        { targetColumn: 'state',         constant: 'draft' },
      ],
      childMaps: [
        {
          sourceArrayFieldKey: 'line_items',
          targetChildModel: 'acc_invoice_lines',
          parentColumn: 'invoiceId',
          wipeBeforeWrite: true,
          columnMap: [
            { targetColumn: 'description', fieldKey: 'description' },
            { targetColumn: 'qty',         fieldKey: 'quantity',   transform: 'as_decimal' },
            { targetColumn: 'unitPrice',   fieldKey: 'unit_price', transform: 'as_decimal' },
            { targetColumn: 'totalAmount', fieldKey: 'total',      transform: 'as_decimal' },
          ],
        },
      ],
      requireValidationPassed: true,
      requireConfidenceMin: '0.80',
      requireApproval: true,
      onConflict: 'skip_if_set',
      isActive: true,
      isSystem: true,
      sequence: 100,
      ownerModuleCode: 'accounting',
    },
    {
      xmlid: 'accounting.tm_bank_statement_to_acc_bank_statements',
      code: 'bank_statement_to_acc_bank_statements',
      name: 'Bank statement → acc_bank_statements',
      description: 'Promotes a parsed bank statement PDF into acc_bank_statements + acc_bank_statement_lines for reconciliation.',
      documentTypeId: 'ref:doc.type_bank_statement',
      documentTypeCode: 'bank_statement',
      targetModel: 'acc_bank_statements',
      targetLabel: 'Bank statement',
      mode: 'create_or_update',
      trigger: 'on_extraction',
      linkStrategy: 'attachment',
      attachmentFilter: { preferPrimary: true },
      columnMap: [
        { targetColumn: 'periodFrom',     fieldKey: 'statement_start_date', transform: 'as_iso_date' },
        { targetColumn: 'periodTo',       fieldKey: 'statement_end_date',   transform: 'as_iso_date' },
        { targetColumn: 'openingBalance', fieldKey: 'opening_balance',      transform: 'as_decimal' },
        { targetColumn: 'closingBalance', fieldKey: 'closing_balance',      transform: 'as_decimal' },
        { targetColumn: 'currencyCode',   fieldKey: 'currency',             transform: 'upper' },
        { targetColumn: 'state',          constant: 'draft' },
      ],
      childMaps: [
        {
          sourceArrayFieldKey: 'transactions',
          targetChildModel: 'acc_bank_statement_lines',
          parentColumn: 'statementId',
          wipeBeforeWrite: true,
          columnMap: [
            { targetColumn: 'txnDate',     fieldKey: 'date',        transform: 'as_iso_date' },
            { targetColumn: 'description', fieldKey: 'description' },
            { targetColumn: 'reference',   fieldKey: 'reference' },
            { targetColumn: 'amount',      fieldKey: 'amount',      transform: 'as_decimal' },
          ],
        },
      ],
      requireValidationPassed: true,
      requireApproval: true,
      onConflict: 'skip_if_set',
      isActive: true,
      isSystem: true,
      sequence: 110,
      ownerModuleCode: 'accounting',
    },
  ],
}
