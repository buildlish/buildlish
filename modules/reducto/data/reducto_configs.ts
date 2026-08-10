/**
 * Seed configs — common Reducto parse / extract profiles that any
 * tenant gets out of the box. DocumentType.extractionTemplate can
 * reference any of these by `configCode`:
 *
 *   extractionTemplate: { kind: 'reducto', configCode: 'invoice_extract' }
 *
 * Schemas here are intentionally minimal; tenants edit them in the
 * admin UI to add their own fields without losing the upgrade path.
 */
export default {
  model: 'reducto_configs',
  noupdate: false,
  records: [
    {
      xmlid: 'reducto.parse_default',
      code: 'parse_default',
      name: 'Default parse (agentic OCR + variable chunks)',
      description: 'Sensible parse defaults for mixed PDFs and scans. Used when no DocumentType-specific config is set.',
      mode: 'parse',
      parseOptions: {
        ocr_mode: 'agentic',
        chunking: { chunk_mode: 'variable', chunk_size: 1024 },
        table_summary: { enabled: true },
        figure_summary: { enabled: true },
      },
      isDefault: true,
      isActive: true,
      isSystem: true,
      sequence: 10,
    },
    {
      xmlid: 'reducto.parse_fast',
      code: 'parse_fast',
      name: 'Fast parse (standard OCR, page chunks)',
      description: 'Lower cost / latency. Good for born-digital PDFs that do not need agentic OCR.',
      mode: 'parse',
      parseOptions: {
        ocr_mode: 'standard',
        chunking: { chunk_mode: 'page' },
        table_summary: { enabled: false },
        figure_summary: { enabled: false },
      },
      isActive: true,
      isSystem: true,
      sequence: 20,
    },
    {
      xmlid: 'reducto.invoice_extract',
      code: 'invoice_extract',
      name: 'Invoice extract',
      description: 'Header + line-item extraction tuned for AP. Map to doc_types.code = "invoice_pdf".',
      mode: 'extract',
      extractSystemPrompt: 'You are an accounts-payable assistant. Extract the invoice header and line items exactly as written; never invent values. Use ISO-4217 codes for currency.',
      generateCitations: true,
      extractArrayMode: false,
      extractSchema: {
        type: 'object',
        properties: {
          invoice_number:   { type: 'string' },
          invoice_date:     { type: 'string', format: 'date' },
          due_date:         { type: 'string', format: 'date' },
          vendor_name:      { type: 'string' },
          vendor_tax_id:    { type: 'string' },
          buyer_name:       { type: 'string' },
          currency:         { type: 'string' },
          subtotal:         { type: 'number' },
          tax_amount:       { type: 'number' },
          total_amount:     { type: 'number' },
          payment_terms:    { type: 'string' },
          purchase_order:   { type: 'string' },
          line_items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                description: { type: 'string' },
                quantity:    { type: 'number' },
                unit_price:  { type: 'number' },
                total:       { type: 'number' },
                tax_rate:    { type: 'number' },
              },
            },
          },
        },
        required: ['invoice_number', 'invoice_date', 'total_amount', 'currency'],
      },
      isActive: true,
      isSystem: true,
      sequence: 100,
    },
    {
      xmlid: 'reducto.passport_extract',
      code: 'passport_extract',
      name: 'Passport extract',
      description: 'MRZ-aware extraction for KYC. Map to doc_types.code = "passport".',
      mode: 'extract',
      extractSystemPrompt: 'Extract passport identity fields from the Machine Readable Zone and printed page. Dates must be ISO-8601. Country codes ISO-3166-1 alpha-3.',
      generateCitations: false,
      extractSchema: {
        type: 'object',
        properties: {
          passport_number: { type: 'string' },
          nationality:     { type: 'string' },
          surname:         { type: 'string' },
          given_names:     { type: 'string' },
          date_of_birth:   { type: 'string', format: 'date' },
          sex:             { type: 'string' },
          place_of_birth:  { type: 'string' },
          issue_date:      { type: 'string', format: 'date' },
          expiry_date:     { type: 'string', format: 'date' },
          issuing_country: { type: 'string' },
        },
        required: ['passport_number', 'expiry_date'],
      },
      isActive: true,
      isSystem: true,
      sequence: 110,
    },
    {
      xmlid: 'reducto.bank_statement_extract',
      code: 'bank_statement_extract',
      name: 'Bank statement extract',
      description: 'Header + transaction lines. Used for reconciliation when no machine feed is available.',
      mode: 'extract',
      extractSystemPrompt: 'Extract bank statement header and every transaction line. Preserve sign conventions: debits negative, credits positive.',
      generateCitations: true,
      extractArrayMode: false,
      extractSchema: {
        type: 'object',
        properties: {
          bank_name:           { type: 'string' },
          account_holder:      { type: 'string' },
          account_number:      { type: 'string' },
          iban:                { type: 'string' },
          currency:            { type: 'string' },
          statement_start_date:{ type: 'string', format: 'date' },
          statement_end_date:  { type: 'string', format: 'date' },
          opening_balance:     { type: 'number' },
          closing_balance:     { type: 'number' },
          transactions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                date:        { type: 'string', format: 'date' },
                description: { type: 'string' },
                reference:   { type: 'string' },
                amount:      { type: 'number' },
                balance:     { type: 'number' },
              },
            },
          },
        },
        required: ['statement_start_date', 'statement_end_date', 'closing_balance'],
      },
      isActive: true,
      isSystem: true,
      sequence: 120,
    },
  ],
}
