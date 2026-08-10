import type { MenuDefinition } from '@buildlish/core'

/**
 * POS menu — the touch-screen terminal as a custom full-page view,
 * plus standard CRUD entries for the back-office side (configure
 * terminals, browse historical orders, audit cash movements, run
 * day-end reports).
 *
 * The terminal entry is sequence 0 because it's the primary
 * cashier surface; everything else is admin work that happens
 * less often.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'POS',
    code: 'pos_root',
    icon: 'store',
    sequence: 28,
    children: [
      // Cashier surface — full-page touch UI.
      { name: 'Terminal', code: 'pos_terminal', icon: 'square-mouse-pointer',
        sequence: 0, metadata: { component: 'pos_terminal', fullPage: true } },
      // ── Operations ──
      { name: 'Orders',           code: 'pos_orders',          model: 'pos_orders',          view_type: 'list', icon: 'receipt-text',  sequence: 10 },
      { name: 'Sessions',          code: 'pos_sessions',        model: 'pos_sessions',        view_type: 'list', icon: 'lock-keyhole',  sequence: 20 },
      { name: 'Cash movements',    code: 'pos_cash_movements',  model: 'pos_cash_movements',  view_type: 'list', icon: 'banknote',      sequence: 30 },
      // ── Catalog (touch grid) ──
      { name: 'Categories',        code: 'pos_categories',      model: 'pos_categories',      view_type: 'list', icon: 'layout-grid',   sequence: 40 },
      { name: 'Category products', code: 'pos_category_products', model: 'pos_category_products', view_type: 'list', icon: 'shopping-bag', sequence: 50 },
      // ── Config ──
      { name: 'Configurations',    code: 'pos_configs',         model: 'pos_configs',         view_type: 'list', icon: 'settings',      sequence: 80 },
      { name: 'Payment methods',   code: 'pos_payment_methods', model: 'pos_payment_methods', view_type: 'list', icon: 'credit-card',   sequence: 90 },
      { name: 'Receipts',          code: 'pos_receipts',        model: 'pos_receipts',        view_type: 'list', icon: 'printer',       sequence: 95 },
    ],
  },
]

export default menus
