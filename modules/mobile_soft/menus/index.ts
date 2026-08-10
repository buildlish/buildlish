import type { MenuDefinition } from '@buildlish/core'

/**
 * Mobile Soft menu — laid out like the MobiSoft home screen, but the
 * master-data leaves point at the STANDARD platform models rather than
 * module-local copies:
 *
 *   Invoices  → mobile_soft's own IMEI transaction docs.
 *   IMEI & Stock → IMEI units (own) + Items (standard `products`).
 *   Vouchers  → own vouchers + trips.
 *   Ledgers   → Chart of Accounts (`acc_accounts`) + General Ledger
 *               (`acc_ledger_entries`) — the accounting module's tables.
 *   Contacts  → Customers / Suppliers (pre-filtered `contacts` tiles).
 *   Setup     → Branches (standard `branches`).
 */
export const menus: MenuDefinition[] = [
  {
    name: 'mobile_soft.menu.invoices',
    code: 'mobile_soft_invoices',
    icon: 'file-text',
    sequence: 10,
    children: [
      { name: 'mobile_soft.menu.sales',            code: 'mobile_soft_inv_sales',            model: 'MsInvoice', view_id: 'msinvoice.sale',            view_type: 'list', icon: 'shopping-cart',   sequence: 10 },
      { name: 'mobile_soft.menu.purchase',         code: 'mobile_soft_inv_purchase',         model: 'MsInvoice', view_id: 'msinvoice.purchase',        view_type: 'list', icon: 'truck',           sequence: 20 },
      { name: 'mobile_soft.menu.sale_return',      code: 'mobile_soft_inv_sale_return',      model: 'MsInvoice', view_id: 'msinvoice.sale_return',     view_type: 'list', icon: 'rotate-ccw',      sequence: 30 },
      { name: 'mobile_soft.menu.purchase_return',  code: 'mobile_soft_inv_purchase_return',  model: 'MsInvoice', view_id: 'msinvoice.purchase_return', view_type: 'list', icon: 'package-x',       sequence: 40 },
      { name: 'mobile_soft.menu.transfer_in',      code: 'mobile_soft_inv_transfer_in',      model: 'MsInvoice', view_id: 'msinvoice.transfer_in',     view_type: 'list', icon: 'download',        sequence: 50 },
      { name: 'mobile_soft.menu.transfer_out',     code: 'mobile_soft_inv_transfer_out',     model: 'MsInvoice', view_id: 'msinvoice.transfer_out',    view_type: 'list', icon: 'upload',          sequence: 60 },
      { name: 'mobile_soft.menu.customer_order',   code: 'mobile_soft_inv_customer_order',   model: 'MsInvoice', view_id: 'msinvoice.customer_order',  view_type: 'list', icon: 'clipboard-list',  sequence: 70 },
      { name: 'mobile_soft.menu.all_invoices',     code: 'mobile_soft_inv_all',              model: 'MsInvoice', view_type: 'list',  icon: 'files',        sequence: 80 },
      { name: 'mobile_soft.menu.invoices_board',   code: 'mobile_soft_inv_board',            model: 'MsInvoice', view_id: 'msinvoice.kanban', view_type: 'kanban', icon: 'kanban-square', sequence: 82 },
    ],
  },
  {
    name: 'mobile_soft.menu.stock',
    code: 'mobile_soft_stock',
    icon: 'smartphone',
    sequence: 20,
    children: [
      { name: 'mobile_soft.menu.imei_units',    code: 'mobile_soft_imei_units',   model: 'MsImeiUnit', view_type: 'list',   icon: 'smartphone', sequence: 10 },
      { name: 'mobile_soft.menu.imei_board',    code: 'mobile_soft_imei_board',   model: 'MsImeiUnit', view_id: 'msimeiunit.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      // Inherited: the universal product catalog.
      { name: 'mobile_soft.menu.items',         code: 'mobile_soft_items',        model: 'products',   view_type: 'list',   icon: 'boxes',      sequence: 20 },
    ],
  },
  {
    name: 'mobile_soft.menu.vouchers',
    code: 'mobile_soft_vouchers',
    icon: 'receipt',
    sequence: 30,
    children: [
      { name: 'mobile_soft.menu.petty_cash',    code: 'mobile_soft_vch_petty_cash',   model: 'MsVoucher', view_id: 'msvoucher.petty_cash',   view_type: 'list', icon: 'wallet',       sequence: 10 },
      { name: 'mobile_soft.menu.bank_payment',  code: 'mobile_soft_vch_bank_payment', model: 'MsVoucher', view_id: 'msvoucher.bank_payment', view_type: 'list', icon: 'banknote',     sequence: 20 },
      { name: 'mobile_soft.menu.bank_receipt',  code: 'mobile_soft_vch_bank_receipt', model: 'MsVoucher', view_id: 'msvoucher.bank_receipt', view_type: 'list', icon: 'hand-coins',   sequence: 30 },
      { name: 'mobile_soft.menu.journal',       code: 'mobile_soft_vch_journal',      model: 'MsVoucher', view_id: 'msvoucher.journal',      view_type: 'list', icon: 'book-open',    sequence: 40 },
      { name: 'mobile_soft.menu.trips',         code: 'mobile_soft_trips',            model: 'MsTrip',    view_type: 'list', icon: 'plane',        sequence: 50 },
      { name: 'mobile_soft.menu.all_vouchers',  code: 'mobile_soft_vch_all',          model: 'MsVoucher', view_type: 'list', icon: 'files',        sequence: 60 },
    ],
  },
  {
    name: 'mobile_soft.menu.ledgers',
    code: 'mobile_soft_ledgers',
    icon: 'book',
    sequence: 40,
    children: [
      // Inherited: the accounting module's chart of accounts + general ledger.
      { name: 'mobile_soft.menu.chart_of_accounts', code: 'mobile_soft_accounts', model: 'acc_accounts',       view_type: 'list', icon: 'network',   sequence: 10 },
      { name: 'mobile_soft.menu.general_ledger',    code: 'mobile_soft_ledger',   model: 'acc_ledger_entries', view_type: 'list', icon: 'book-open', sequence: 20 },
    ],
  },
  {
    name: 'mobile_soft.menu.contacts',
    code: 'mobile_soft_contacts',
    icon: 'users',
    sequence: 50,
    children: [
      // Inherited: the standard contact book, pre-filtered.
      { name: 'mobile_soft.menu.customers', code: 'mobile_soft_customers', model: 'contacts', view_id: 'mscontacts.customers', view_type: 'list', icon: 'user',  sequence: 10 },
      { name: 'mobile_soft.menu.suppliers', code: 'mobile_soft_suppliers', model: 'contacts', view_id: 'mscontacts.suppliers', view_type: 'list', icon: 'truck', sequence: 20 },
      { name: 'mobile_soft.menu.all_contacts', code: 'mobile_soft_all_contacts', model: 'contacts', view_type: 'list', icon: 'users', sequence: 30 },
    ],
  },
  {
    name: 'mobile_soft.menu.setup',
    code: 'mobile_soft_setup',
    icon: 'settings-2',
    sequence: 90,
    children: [
      // Inherited: base branches.
      { name: 'mobile_soft.menu.branches', code: 'mobile_soft_branches', model: 'branches', view_type: 'list', icon: 'building-2', sequence: 10 },
    ],
  },
]
