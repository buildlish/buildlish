/**
 * Accounting-owned DocumentTypes — taxonomy for AP intake parsing.
 * The `invoice_pdf` type is wired to Reducto's invoice_extract config;
 * an uploaded vendor bill is parsed automatically and the extracted
 * fields are routed into acc_invoices via the matching
 * doc_target_mappings row in document_target_mappings.ts.
 */
export default {
  model: 'doc_types',
  noupdate: false,
  records: [
    {
      xmlid: 'accounting.doc_type_invoice_pdf',
      code: 'invoice_pdf',
      name: 'Vendor invoice (PDF)',
      namePlural: 'Vendor invoices',
      description: 'Inbound vendor invoice or bill. Parsed for header + line items, mapped to acc_invoices.',
      category: 'financial',
      domainHints: ['accounting'],
      aliases: ['invoice', 'bill', 'vendor bill', 'فاتورة', 'فاتورة مورد'],
      icon: 'file-text',
      color: '#10b981',
      sequence: 50,
      allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg', 'image/heic'],
      fieldSchema: [
        { key: 'invoice_number', label: 'Invoice no.', type: 'string', required: true },
        { key: 'invoice_date',   label: 'Invoice date', type: 'date',   required: true },
        { key: 'due_date',       label: 'Due date',     type: 'date' },
        { key: 'vendor_name',    label: 'Vendor',       type: 'string' },
        { key: 'vendor_tax_id',  label: 'Vendor tax ID', type: 'string' },
        { key: 'currency',       label: 'Currency',     type: 'string' },
        { key: 'subtotal',       label: 'Subtotal',     type: 'decimal' },
        { key: 'tax_amount',     label: 'Tax',          type: 'decimal' },
        { key: 'total_amount',   label: 'Total',        type: 'decimal', required: true },
        { key: 'payment_terms',  label: 'Terms',        type: 'string' },
        { key: 'purchase_order', label: 'PO ref',       type: 'string' },
      ],
      extractionTemplate: {
        kind: 'reducto',
        configCode: 'invoice_extract',
      },
      aiAutoExtract: true,
      aiConfidenceThreshold: '0.85',
      defaultSensitivity: 'confidential',
      defaultAccessLevel: 'team',
      isRequestable: false,
      isSystem: true,
      isActive: true,
    },
  ],
}
