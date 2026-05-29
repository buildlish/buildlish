import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Procurement',
    code: 'opspur_main',
    icon: 'shopping-bag',
    sequence: 10,
    children: [
      { name: 'Requisitions',    code: 'opspur_pr',        model: 'PurchaseRequisition', view_type: 'kanban', icon: 'file-plus',     sequence: 10 },
      { name: 'RFQs',            code: 'opspur_rfqs',      model: 'Rfq',                 view_type: 'list',   icon: 'file-question', sequence: 20 },
      { name: 'RFQ responses',   code: 'opspur_rfq_resp',  model: 'RfqResponse',         view_type: 'list',   icon: 'inbox',         sequence: 30 },
      { name: 'Purchase orders', code: 'opspur_orders',    model: 'PurchaseOrder',       view_type: 'list',   icon: 'shopping-bag',  sequence: 40 },
      { name: 'Order lines',     code: 'opspur_lines',     model: 'PurchaseOrderLine',   view_type: 'list',   icon: 'list',          sequence: 50 },
      { name: 'Blanket orders',  code: 'opspur_blanket',   model: 'BlanketOrder',        view_type: 'kanban', icon: 'repeat',        sequence: 60 },
    ],
  },
  {
    name: 'Receiving',
    code: 'opspur_recv',
    icon: 'package-check',
    sequence: 20,
    children: [
      { name: 'Goods receipts',  code: 'opspur_grn',       model: 'GoodsReceipt',     view_type: 'list', icon: 'package-check', sequence: 10 },
      { name: 'Receipt lines',   code: 'opspur_grnl',      model: 'GoodsReceiptLine', view_type: 'list', icon: 'list-checks',   sequence: 20 },
    ],
  },
  {
    name: 'Invoicing',
    code: 'opspur_bills',
    icon: 'receipt',
    sequence: 30,
    children: [
      { name: 'Vendor bills',    code: 'opspur_vb',        model: 'VendorBill',     view_type: 'list', icon: 'receipt',        sequence: 10 },
      { name: 'Bill lines',      code: 'opspur_vbl',       model: 'VendorBillLine', view_type: 'list', icon: 'list',           sequence: 20 },
    ],
  },
  {
    name: 'Vendors',
    code: 'opspur_vendors',
    icon: 'truck',
    sequence: 90,
    children: [
      { name: 'Vendor pricelists', code: 'opspur_vendor_pricelists', model: 'VendorPricelist', view_type: 'list', icon: 'tag', sequence: 10 },
    ],
  },
]
