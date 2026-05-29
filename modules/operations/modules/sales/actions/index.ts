/**
 * Sales server actions — toolbar buttons that drive the SO state machine.
 * `states` controls when each button appears (matches the current `state`).
 */
export const actions = [
  { name: 'Send quotation',  code: 'sales_send',     type: 'server', model: 'ops_sales_orders', method: 'actionSend',          multi: true,  states: ['draft'],                stateField: 'state', icon: 'send',         sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Confirm order',   code: 'sales_confirm',  type: 'server', model: 'ops_sales_orders', method: 'actionConfirm',       multi: true,  states: ['draft', 'sent'],        stateField: 'state', icon: 'check-circle', sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Mark delivered',  code: 'sales_deliver',  type: 'server', model: 'ops_sales_orders', method: 'actionMarkDelivered', multi: true,  states: ['confirmed'],            stateField: 'state', icon: 'truck',        sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Create invoice',  code: 'sales_invoice',  type: 'server', model: 'ops_sales_orders', method: 'actionInvoice',       multi: true,  states: ['confirmed', 'done'],    stateField: 'state', icon: 'file-text',    sequence: 40, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Cancel',          code: 'sales_cancel',   type: 'server', model: 'ops_sales_orders', method: 'actionCancel',        multi: true,  states: ['draft', 'sent', 'confirmed', 'done'], stateField: 'state', confirm: 'Cancel this order? This will reverse any related entries.', icon: 'x-circle', sequence: 90, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Reset to draft',  code: 'sales_reset',    type: 'server', model: 'ops_sales_orders', method: 'actionResetToDraft',  multi: false, states: ['cancelled', 'sent'],    stateField: 'state', icon: 'rotate-ccw',   sequence: 99, isActive: true, bindingViewTypes: ['form'] },
]
