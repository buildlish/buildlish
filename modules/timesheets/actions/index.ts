export const actions = [
  // ── Time Entry ───────────────────────────────────────────────────
  { name: 'Submit',  code: 'te_submit',  type: 'server', model: 'ts_time_entries', method: 'actionSubmit',  multi: true, states: ['draft'],             stateField: 'state', icon: 'send',         sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Approve', code: 'te_approve', type: 'server', model: 'ts_time_entries', method: 'actionApprove', multi: true, states: ['submitted'],         stateField: 'state', icon: 'check-circle', sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Reject',  code: 'te_reject',  type: 'server', model: 'ts_time_entries', method: 'actionReject',  multi: true, states: ['submitted'],         stateField: 'state', icon: 'thumbs-down',  sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Timesheet (weekly) ────────────────────────────────────────────
  { name: 'Submit timesheet',  code: 'ts_submit',  type: 'server', model: 'ts_timesheets', method: 'actionSubmit',  multi: true, states: ['draft', 'reopened'], stateField: 'state', icon: 'send',         sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Approve timesheet', code: 'ts_approve', type: 'server', model: 'ts_timesheets', method: 'actionApprove', multi: true, states: ['submitted'],          stateField: 'state', icon: 'check-circle', sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Reject timesheet',  code: 'ts_reject',  type: 'server', model: 'ts_timesheets', method: 'actionReject',  multi: true, states: ['submitted'],          stateField: 'state', icon: 'thumbs-down',  sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Reopen timesheet',  code: 'ts_reopen',  type: 'server', model: 'ts_timesheets', method: 'actionReopen',  multi: true, states: ['approved', 'rejected'], stateField: 'state', confirm: 'Reopen this approved timesheet?', icon: 'unlock', sequence: 40, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Timer ─────────────────────────────────────────────────────────
  { name: 'Pause',  code: 'timer_pause',  type: 'server', model: 'ts_timers', method: 'actionPause',  multi: true, states: ['running'],         stateField: 'state', icon: 'pause',        sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Resume', code: 'timer_resume', type: 'server', model: 'ts_timers', method: 'actionResume', multi: true, states: ['paused'],          stateField: 'state', icon: 'play',         sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Stop',   code: 'timer_stop',   type: 'server', model: 'ts_timers', method: 'actionStop',   multi: true, states: ['running', 'paused'], stateField: 'state', icon: 'square',     sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Leave Request ─────────────────────────────────────────────────
  { name: 'Submit leave',  code: 'lr_submit',  type: 'server', model: 'ts_leave_requests', method: 'actionSubmit',  multi: true, states: ['draft'],     stateField: 'state', icon: 'send',         sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Approve leave', code: 'lr_approve', type: 'server', model: 'ts_leave_requests', method: 'actionApprove', multi: true, states: ['submitted'], stateField: 'state', icon: 'check-circle', sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Reject leave',  code: 'lr_reject',  type: 'server', model: 'ts_leave_requests', method: 'actionReject',  multi: true, states: ['submitted'], stateField: 'state', icon: 'thumbs-down',  sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Cancel leave',  code: 'lr_cancel',  type: 'server', model: 'ts_leave_requests', method: 'actionCancel',  multi: true, states: ['draft', 'submitted', 'approved'], stateField: 'state', confirm: 'Cancel this leave request?', icon: 'x-circle', sequence: 90, isActive: true, bindingViewTypes: ['form', 'list'] },
]
