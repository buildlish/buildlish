export const actions = [
  // ── Project ──────────────────────────────────────────────────────
  { name: 'Start',     code: 'proj_start',    type: 'server', model: 'projects', method: 'actionStart',    multi: true, states: ['draft'],            stateField: 'state', icon: 'play',         sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Hold',      code: 'proj_hold',     type: 'server', model: 'projects', method: 'actionHold',     multi: true, states: ['in_progress'],      stateField: 'state', icon: 'pause',        sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Resume',    code: 'proj_resume',   type: 'server', model: 'projects', method: 'actionResume',   multi: true, states: ['on_hold'],          stateField: 'state', icon: 'play-circle',  sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Complete',  code: 'proj_complete', type: 'server', model: 'projects', method: 'actionComplete', multi: true, states: ['in_progress', 'on_hold'], stateField: 'state', icon: 'check-circle', sequence: 40, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Cancel',    code: 'proj_cancel',   type: 'server', model: 'projects', method: 'actionCancel',   multi: true, states: ['draft', 'in_progress', 'on_hold'], stateField: 'state', confirm: 'Cancel this project? Open work will be marked cancelled too.', icon: 'x-circle', sequence: 90, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Milestone ────────────────────────────────────────────────────
  { name: 'Complete milestone', code: 'ms_complete', type: 'server', model: 'project_milestones', method: 'actionComplete', multi: true, states: ['pending', 'in_progress'], stateField: 'state', icon: 'check-circle', sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Cancel milestone',   code: 'ms_cancel',   type: 'server', model: 'project_milestones', method: 'actionCancel',   multi: true, states: ['pending', 'in_progress'], stateField: 'state', icon: 'x-circle',     sequence: 90, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Task ─────────────────────────────────────────────────────────
  { name: 'Start work',     code: 'task_start',    type: 'server', model: 'project_tasks', method: 'actionStart',         multi: true, states: ['backlog', 'todo', 'blocked'], stateField: 'state', icon: 'play',          sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Request review', code: 'task_review',   type: 'server', model: 'project_tasks', method: 'actionRequestReview', multi: true, states: ['in_progress'],                stateField: 'state', icon: 'eye',           sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Block',          code: 'task_block',    type: 'server', model: 'project_tasks', method: 'actionBlock',         multi: true, states: ['todo', 'in_progress'],        stateField: 'state', icon: 'octagon-alert', sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Complete',       code: 'task_complete', type: 'server', model: 'project_tasks', method: 'actionComplete',      multi: true, states: ['todo', 'in_progress', 'in_review', 'blocked'], stateField: 'state', icon: 'check-circle', sequence: 40, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Cancel',         code: 'task_cancel',   type: 'server', model: 'project_tasks', method: 'actionCancel',        multi: true, states: ['backlog', 'todo', 'in_progress', 'blocked'], stateField: 'state', confirm: 'Cancel this task?', icon: 'x-circle', sequence: 90, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Sprint ───────────────────────────────────────────────────────
  { name: 'Start sprint',    code: 'sprint_start',    type: 'server', model: 'project_sprints', method: 'actionStart',       multi: true, states: ['planning'],            stateField: 'state', icon: 'play',         sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Enter review',    code: 'sprint_review',   type: 'server', model: 'project_sprints', method: 'actionEnterReview', multi: true, states: ['active'],              stateField: 'state', icon: 'eye',          sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Complete sprint', code: 'sprint_complete', type: 'server', model: 'project_sprints', method: 'actionComplete',    multi: true, states: ['review', 'active'],    stateField: 'state', icon: 'check-circle', sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Cancel sprint',   code: 'sprint_cancel',   type: 'server', model: 'project_sprints', method: 'actionCancel',      multi: true, states: ['planning', 'active', 'review'], stateField: 'state', icon: 'x-circle', sequence: 90, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Risk ─────────────────────────────────────────────────────────
  { name: 'Mark occurred', code: 'risk_occurred', type: 'server', model: 'project_risks', method: 'actionMarkOccurred', multi: true, states: ['identified', 'assessed', 'mitigated'], stateField: 'state', confirm: 'Mark this risk as occurred? This is a real incident.', icon: 'alert-octagon', sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Mark mitigated',code: 'risk_mitigate', type: 'server', model: 'project_risks', method: 'actionMitigate',     multi: true, states: ['identified', 'assessed'],              stateField: 'state', icon: 'shield-check',     sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Close',         code: 'risk_close',    type: 'server', model: 'project_risks', method: 'actionClose',        multi: true, states: ['mitigated', 'occurred'],               stateField: 'state', icon: 'archive',          sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Expense ──────────────────────────────────────────────────────
  { name: 'Submit',     code: 'exp_submit',    type: 'server', model: 'project_expenses', method: 'actionSubmit',    multi: true, states: ['draft'],                stateField: 'state', icon: 'send',         sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Approve',    code: 'exp_approve',   type: 'server', model: 'project_expenses', method: 'actionApprove',   multi: true, states: ['submitted'],            stateField: 'state', icon: 'check-circle', sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Reject',     code: 'exp_reject',    type: 'server', model: 'project_expenses', method: 'actionReject',    multi: true, states: ['submitted'],            stateField: 'state', icon: 'thumbs-down',  sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Reimburse',  code: 'exp_reimburse', type: 'server', model: 'project_expenses', method: 'actionReimburse', multi: true, states: ['approved'],             stateField: 'state', icon: 'wallet',       sequence: 40, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Cancel',     code: 'exp_cancel',    type: 'server', model: 'project_expenses', method: 'actionCancel',    multi: true, states: ['draft', 'submitted'],   stateField: 'state', confirm: 'Cancel this expense?', icon: 'x-circle', sequence: 90, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Update ───────────────────────────────────────────────────────
  { name: 'Publish update', code: 'upd_publish', type: 'server', model: 'project_updates', method: 'actionPublish',   multi: true, icon: 'megaphone', sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Email to client',code: 'upd_email',   type: 'server', model: 'project_updates', method: 'actionSendEmail', multi: true, icon: 'mail',      sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Budget ───────────────────────────────────────────────────────
  { name: 'Approve budget',  code: 'bud_approve', type: 'server', model: 'project_budgets', method: 'actionApprove',  multi: true, states: ['draft'],     stateField: 'state', icon: 'check-circle', sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Activate budget', code: 'bud_activate',type: 'server', model: 'project_budgets', method: 'actionActivate', multi: true, states: ['approved'],  stateField: 'state', icon: 'play',         sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Close budget',    code: 'bud_close',   type: 'server', model: 'project_budgets', method: 'actionClose',    multi: true, states: ['active'],    stateField: 'state', icon: 'archive',      sequence: 30, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Template ─────────────────────────────────────────────────────
  { name: 'Use this template', code: 'tpl_instantiate', type: 'server', model: 'project_templates', method: 'actionInstantiate', multi: false, icon: 'sparkles', sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },

  // ── Comment ──────────────────────────────────────────────────────
  { name: 'Resolve thread', code: 'cmt_resolve', type: 'server', model: 'project_task_comments', method: 'actionResolve', multi: true, icon: 'check', sequence: 10, isActive: true, bindingViewTypes: ['form', 'list'] },
  { name: 'Pin',            code: 'cmt_pin',     type: 'server', model: 'project_task_comments', method: 'actionPin',     multi: true, icon: 'pin',   sequence: 20, isActive: true, bindingViewTypes: ['form', 'list'] },
]
