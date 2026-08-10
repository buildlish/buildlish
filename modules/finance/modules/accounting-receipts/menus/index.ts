import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Receipts',
    code: 'acc_receipts',
    icon: 'scan-text',
    sequence: 25,
    children: [
      { name: 'All receipts',      code: 'ar_all',     model: 'AccReceipt',                 view_type: 'list',   icon: 'list',           sequence: 10 },
      { name: 'Pipeline',          code: 'ar_kanban',  model: 'AccReceipt',                 view_id: 'accreceipt.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Awaiting my review',code: 'ar_review',  model: 'AccReceipt',                 view_type: 'list',   icon: 'inbox',          sequence: 14 },
      { name: 'Failed extraction', code: 'ar_failed',  model: 'AccReceipt',                 view_type: 'list',   icon: 'alert-triangle', sequence: 16 },
      { name: 'Duplicates',        code: 'ar_dup',     model: 'AccReceipt',                 view_type: 'list',   icon: 'copy',           sequence: 18 },
      { name: 'Extraction runs',   code: 'ar_runs',    model: 'AccReceiptExtractionRun',    view_type: 'list',   icon: 'activity',       sequence: 30 },
    ],
  },
  {
    name: 'Setup',
    code: 'acc_receipts_setup',
    icon: 'settings-2',
    sequence: 96,
    children: [
      { name: 'Inbox channels',   code: 'ar_chans',  model: 'AccReceiptInboxChannel',   view_type: 'list', icon: 'inbox',    sequence: 10 },
      { name: 'Vendor codings',   code: 'ar_vc',     model: 'AccReceiptVendorCoding',   view_type: 'list', icon: 'book-open',sequence: 20 },
    ],
  },
]
