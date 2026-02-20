export const quotationViews = [
  {
    id: 'salesquotation.list', name: 'Quotations', model: 'SalesQuotation', type: 'list', module: 'sales', is_default: true,
    definition: {
      id: 'salesquotation.list', name: 'Quotations', type: 'list', model: 'SalesQuotation',
      fields: {
        name: { type: 'string', string: 'Number' },
        customerId: { type: 'many2one', string: 'Customer', relation: 'companies' },
        salespersonId: { type: 'many2one', string: 'Salesperson', relation: 'users' },
        teamId: { type: 'many2one', string: 'Sales Team', relation: 'sales_teams' },
        quotationDate: { type: 'date', string: 'Quotation Date' },
        validityDate: { type: 'date', string: 'Expiration' },
        untaxedAmount: { type: 'decimal', string: 'Untaxed Amount' },
        totalAmount: { type: 'decimal', string: 'Total' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'my', name: 'My Quotations', domain: [], default: true },
        { id: 'draft', name: 'Draft', domain: [['status','=','draft']] },
        { id: 'sent', name: 'Sent', domain: [['status','=','sent']] },
        { id: 'confirmed', name: 'Confirmed', domain: [['status','=','confirmed']] },
        { id: 'cancelled', name: 'Cancelled', domain: [['status','=','cancelled']] },
        { id: 'expired', name: 'Expired', domain: [['status','=','expired']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['quotationDate'], limit: 20,
    }
  },
  {
    id: 'salesquotation.form', name: 'Quotation', model: 'SalesQuotation', type: 'form', module: 'sales', is_default: true,
    definition: {
      id: 'salesquotation.form', name: 'Quotation', type: 'form', model: 'SalesQuotation', edit: true,
      toolbar: {
        actions: [
          { id: 'send', name: 'Send by Email', type: 'action' as const, icon: 'send', variant: 'default' as const, primary: true, domain: [['status', 'in', ['draft', 'sent']]] },
          { id: 'confirm', name: 'Confirm', type: 'object' as const, method: 'confirm', icon: 'check', variant: 'outline' as const, primary: true, domain: [['status', '=', 'sent']] },
          { id: 'cancel', name: 'Cancel', type: 'object' as const, method: 'cancel', icon: 'x', variant: 'destructive' as const, primary: false, confirm: 'Are you sure you want to cancel this quotation?', domain: [['status', 'in', ['draft', 'sent']]] },
        ],
      },
      fields: {
        name: { type: 'string', string: 'Quotation Number', required: true },
        reference: { type: 'string', string: 'Customer Reference' },
        customerId: { type: 'many2one', string: 'Customer', relation: 'companies', required: true },
        contactName: { type: 'string', string: 'Contact Name' },
        contactEmail: { type: 'email', string: 'Contact Email' },
        contactPhone: { type: 'phone', string: 'Contact Phone' },
        quotationDate: { type: 'date', string: 'Quotation Date' },
        validityDate: { type: 'date', string: 'Expiration Date' },
        salespersonId: { type: 'many2one', string: 'Salesperson', relation: 'users' },
        teamId: { type: 'many2one', string: 'Sales Team', relation: 'sales_teams' },
        currencyId: { type: 'many2one', string: 'Currency', relation: 'currencies' },
        status: { type: 'enum', string: 'Status' },
        paymentTerms: { type: 'string', string: 'Payment Terms' },
        deliveryTerms: { type: 'string', string: 'Delivery Terms' },
        untaxedAmount: { type: 'decimal', string: 'Untaxed Amount', readonly: true },
        taxAmount: { type: 'decimal', string: 'Tax Amount', readonly: true },
        totalAmount: { type: 'decimal', string: 'Total', readonly: true },
        shippingStreet: { type: 'string', string: 'Street' },
        shippingCity: { type: 'string', string: 'City' },
        shippingState: { type: 'string', string: 'State' },
        shippingZip: { type: 'string', string: 'Zip' },
        shippingCountry: { type: 'string', string: 'Country' },
        notes: { type: 'text', string: 'Terms & Conditions' },
        internalNotes: { type: 'text', string: 'Internal Notes' },
        lines: {
          type: 'one2many',
          string: 'Quotation Lines',
          relation: 'sales_quotation_lines',
          foreignKey: 'quotationId',
          columns: {
            productName:   { type: 'string', string: 'Product', required: true },
            description:   { type: 'text', string: 'Description' },
            quantity:      { type: 'decimal', string: 'Qty', width: 80 },
            unitOfMeasure: { type: 'string', string: 'UoM', width: 80 },
            unitPrice:     { type: 'decimal', string: 'Unit Price', width: 100 },
            discount:      { type: 'decimal', string: 'Disc %', width: 80 },
            taxRate:       { type: 'decimal', string: 'Tax %', width: 80 },
            subtotal:      { type: 'decimal', string: 'Subtotal', readonly: true, width: 100 },
          },
          compute: {
            subtotal: '(quantity || 0) * (unitPrice || 0) * (1 - (discount || 0) / 100)',
            taxAmount: '(subtotal || 0) * ((taxRate || 0) / 100)',
            total: '(subtotal || 0) + (taxAmount || 0)',
          },
          totals: {
            untaxedAmount: { sum: 'subtotal' },
            taxAmount: { sum: 'taxAmount' },
            totalAmount: { sum: 'total' },
          },
        },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'reference', 'customerId', 'status', 'quotationDate', 'validityDate'] }
        ],
        tabs: [
          { name: 'Order Lines', groups: [
            { columns: 1, fields: ['lines'] },
            { string: 'Amounts', columns: 3, fields: ['untaxedAmount', 'taxAmount', 'totalAmount'] },
          ]},
          { name: 'Other Info', groups: [
            { string: 'Sales', columns: 2, fields: ['salespersonId', 'teamId', 'currencyId'] },
            { string: 'Terms', columns: 2, fields: ['paymentTerms', 'deliveryTerms'] },
          ]},
          { name: 'Shipping', groups: [
            { string: 'Shipping Address', columns: 2, fields: ['contactName', 'contactEmail', 'contactPhone', 'shippingStreet', 'shippingCity', 'shippingState', 'shippingZip', 'shippingCountry'] },
          ]},
          { name: 'Notes', groups: [
            { string: 'Terms & Conditions', columns: 1, fields: ['notes'] },
            { string: 'Internal Notes', columns: 1, fields: ['internalNotes'] },
          ]},
        ],
        footer: [
          { fields: ['chatter'] }
        ],
      },
    }
  },
]
