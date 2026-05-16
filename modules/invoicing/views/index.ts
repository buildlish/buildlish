const auto = (id: string, model: string, cols: Record<string, any>, layout?: any) => [
  {
    id: `${id}.list`, name: id, model, type: 'list', module: 'invoicing', is_default: true,
    definition: {
      id: `${id}.list`, name: id, type: 'list', model,
      search: true, create: true, edit: true, delete: true, orderBy: ['-createdAt'],
      fields: cols,
    },
  },
  {
    id: `${id}.form`, name: id, model, type: 'form', module: 'invoicing', is_default: true,
    definition: {
      id: `${id}.form`, name: id, type: 'form', model, edit: true,
      fields: cols,
      layout: layout || { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
    },
  },
]

const invoiceFields = {
  number:      { type: 'string',   string: 'Number' },
  reference:   { type: 'string',   string: 'Reference' },
  type:        { type: 'enum',     string: 'Type' },
  contactId:   { type: 'many2one', string: 'Contact', reference: 'contacts' },
  issueDate:   { type: 'date',     string: 'Issue date' },
  dueDate:     { type: 'date',     string: 'Due date' },
  currencyId:  { type: 'many2one', string: 'Currency', reference: 'currencies' },
  subtotal:    { type: 'decimal',  string: 'Subtotal' },
  taxTotal:    { type: 'decimal',  string: 'Tax' },
  discount:    { type: 'decimal',  string: 'Discount' },
  total:       { type: 'decimal',  string: 'Total' },
  amountPaid:  { type: 'decimal',  string: 'Paid' },
  amountDue:   { type: 'decimal',  string: 'Due' },
  status:      { type: 'enum',     string: 'Status' },
  notes:       { type: 'text',     string: 'Notes' },
  internalNote:{ type: 'text',     string: 'Internal note' },
}

const invoiceLineFields = {
  invoiceId:       { type: 'many2one', string: 'Invoice', reference: 'invoices' },
  productId:       { type: 'many2one', string: 'Product', reference: 'products' },
  name:            { type: 'string',   string: 'Description' },
  sku:             { type: 'string',   string: 'SKU' },
  quantity:        { type: 'decimal',  string: 'Qty' },
  uomId:           { type: 'many2one', string: 'UoM', reference: 'uoms' },
  unitPrice:       { type: 'decimal',  string: 'Unit price' },
  discountPercent: { type: 'decimal',  string: 'Disc %' },
  taxPercent:      { type: 'decimal',  string: 'Tax %' },
  subtotal:        { type: 'decimal',  string: 'Subtotal' },
  taxAmount:       { type: 'decimal',  string: 'Tax' },
  total:           { type: 'decimal',  string: 'Total' },
  sequence:        { type: 'integer',  string: 'Seq' },
}

const paymentFields = {
  number:     { type: 'string',   string: 'Number' },
  reference:  { type: 'string',   string: 'Reference' },
  direction:  { type: 'enum',     string: 'Direction' },
  contactId:  { type: 'many2one', string: 'Contact', reference: 'contacts' },
  invoiceId:  { type: 'many2one', string: 'Invoice', reference: 'invoices' },
  amount:     { type: 'decimal',  string: 'Amount' },
  currencyId: { type: 'many2one', string: 'Currency', reference: 'currencies' },
  method:     { type: 'enum',     string: 'Method' },
  paidAt:     { type: 'datetime', string: 'Paid at' },
  status:     { type: 'enum',     string: 'Status' },
  notes:      { type: 'text',     string: 'Notes' },
}

export const allViews = [
  ...auto('invoice', 'Invoice', invoiceFields, {
    header: [{ columns: 2, fields: ['number', 'type', 'contactId', 'status'] }],
    tabs: [
      { name: 'Header',  groups: [{ columns: 2, fields: ['reference', 'issueDate', 'dueDate', 'currencyId'] }] },
      { name: 'Totals',  groups: [{ columns: 3, fields: ['subtotal', 'taxTotal', 'discount', 'total', 'amountPaid', 'amountDue'] }] },
      { name: 'Notes',   groups: [{ columns: 1, fields: ['notes', 'internalNote'] }] },
    ],
  }),
  ...auto('invoice_line', 'InvoiceLine', invoiceLineFields),
  ...auto('payment', 'Payment', paymentFields, {
    header: [{ columns: 2, fields: ['number', 'direction', 'contactId', 'status'] }],
    tabs: [
      { name: 'Payment', groups: [{ columns: 2, fields: ['invoiceId', 'amount', 'currencyId', 'method', 'paidAt', 'reference'] }] },
      { name: 'Notes',   groups: [{ columns: 1, fields: ['notes'] }] },
    ],
  }),
]
