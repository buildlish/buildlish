export const orderViews = [
  {
    id: 'salesorder.list', name: 'Sales Orders', model: 'SalesOrder', type: 'list', module: 'sales', is_default: true,
    definition: {
      id: 'salesorder.list', name: 'Sales Orders', type: 'list', model: 'SalesOrder',
      fields: {
        name: { type: 'string', string: 'Order Number' },
        customerId: { type: 'many2one', string: 'Customer', relation: 'companies' },
        salespersonId: { type: 'many2one', string: 'Salesperson', relation: 'users' },
        teamId: { type: 'many2one', string: 'Sales Team', relation: 'sales_teams' },
        orderDate: { type: 'date', string: 'Order Date' },
        untaxedAmount: { type: 'decimal', string: 'Untaxed Amount' },
        totalAmount: { type: 'decimal', string: 'Total' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        invoiceStatus: { type: 'enum', string: 'Invoice Status', widget: 'badge' },
        deliveryStatus: { type: 'enum', string: 'Delivery', widget: 'badge' },
        priority: { type: 'enum', string: 'Priority', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'my', name: 'My Orders', domain: [], default: true },
        { id: 'draft', name: 'Draft', domain: [['status','=','draft']] },
        { id: 'confirmed', name: 'Confirmed', domain: [['status','=','confirmed']] },
        { id: 'in_progress', name: 'In Progress', domain: [['status','=','in_progress']] },
        { id: 'done', name: 'Done', domain: [['status','=','done']] },
        { id: 'to_invoice', name: 'To Invoice', domain: [['invoiceStatus','=','to_invoice']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['orderDate'], limit: 20,
    }
  },
  {
    id: 'salesorder.form', name: 'Sales Order', model: 'SalesOrder', type: 'form', module: 'sales', is_default: true,
    definition: {
      id: 'salesorder.form', name: 'Sales Order', type: 'form', model: 'SalesOrder', edit: true,
      toolbar: {
        actions: [
          { id: 'confirm', name: 'Confirm', type: 'object' as const, method: 'confirm', icon: 'check', variant: 'default' as const, primary: true, domain: [['status', '=', 'draft']] },
          { id: 'send_email', name: 'Send by Email', type: 'action' as const, icon: 'mail', variant: 'outline' as const, primary: true },
          { id: 'report', name: 'Sales Order Report', type: 'print' as const, icon: 'file-text', variant: 'outline' as const, primary: false },
          { id: 'cancel', name: 'Cancel Order', type: 'object' as const, method: 'cancel', icon: 'x', variant: 'destructive' as const, primary: false, confirm: 'Are you sure you want to cancel this order?', domain: [['status', 'in', ['draft', 'confirmed']]] },
          { id: 'lock', name: 'Lock', type: 'object' as const, method: 'lock', icon: 'lock', primary: false, domain: [['status', '=', 'confirmed']] },
        ],
      },
      fields: {
        name: { type: 'string', string: 'Order Number', required: true },
        reference: { type: 'string', string: 'Customer Reference' },
        customerId: { type: 'many2one', string: 'Customer', relation: 'companies', required: true },
        contactName: { type: 'string', string: 'Contact Name' },
        contactEmail: { type: 'email', string: 'Contact Email' },
        contactPhone: { type: 'phone', string: 'Contact Phone' },
        orderDate: { type: 'date', string: 'Order Date' },
        commitmentDate: { type: 'date', string: 'Commitment Date' },
        salespersonId: { type: 'many2one', string: 'Salesperson', relation: 'users' },
        teamId: { type: 'many2one', string: 'Sales Team', relation: 'sales_teams' },
        currencyId: { type: 'many2one', string: 'Currency', relation: 'currencies' },
        status: { type: 'enum', string: 'Status' },
        invoiceStatus: { type: 'enum', string: 'Invoice Status' },
        deliveryStatus: { type: 'enum', string: 'Delivery Status' },
        priority: { type: 'enum', string: 'Priority' },
        quotationId: { type: 'many2one', string: 'Source Quotation', relation: 'sales_quotations' },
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
          string: 'Order Lines',
          relation: 'sales_order_lines',
          foreignKey: 'orderId',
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
          { columns: 2, fields: ['name', 'reference', 'customerId', 'status', 'orderDate', 'commitmentDate'] }
        ],
        tabs: [
          { name: 'Order Lines', groups: [
            { columns: 1, fields: ['lines'] },
            { string: 'Amounts', columns: 3, fields: ['untaxedAmount', 'taxAmount', 'totalAmount'] },
          ]},
          { name: 'Other Info', groups: [
            { string: 'Sales', columns: 2, fields: ['salespersonId', 'teamId', 'currencyId', 'quotationId'] },
            { string: 'Tracking', columns: 2, fields: ['priority', 'invoiceStatus', 'deliveryStatus'] },
            { string: 'Terms', columns: 2, fields: ['paymentTerms', 'deliveryTerms'] },
          ]},
          { name: 'Shipping', groups: [
            { string: 'Contact', columns: 2, fields: ['contactName', 'contactEmail', 'contactPhone'] },
            { string: 'Shipping Address', columns: 2, fields: ['shippingStreet', 'shippingCity', 'shippingState', 'shippingZip', 'shippingCountry'] },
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
