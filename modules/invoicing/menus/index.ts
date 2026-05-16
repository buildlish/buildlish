import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Invoicing',
    code: 'invoicing_main',
    icon: 'file-text',
    sequence: 10,
    children: [
      { name: 'All invoices',     code: 'invoicing_invoices',     model: 'Invoice',     view_type: 'list', icon: 'file-text', sequence: 10 },
      { name: 'Customer invoices',code: 'invoicing_cust_invoices',model: 'Invoice',     view_type: 'list', icon: 'arrow-down-circle', sequence: 20 },
      { name: 'Vendor bills',     code: 'invoicing_vendor_bills', model: 'Invoice',     view_type: 'list', icon: 'arrow-up-circle',   sequence: 30 },
      { name: 'Payments',         code: 'invoicing_payments',     model: 'Payment',     view_type: 'list', icon: 'wallet',     sequence: 40 },
    ],
  },
]
