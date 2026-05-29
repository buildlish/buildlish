/**
 * Template tasks for the seeded onboarding journeys. Each task is
 * placed in a stage (pre_day_one → post_exit) with an offset (days
 * from start) and a due offset, an assignee rule, and a task kind so
 * the runtime can route + execute it (e.g. `document_request` →
 * spawns the docs request bundle, `asset_assignment` → opens an
 * IT ticket, `training_enrollment` → enrols in a course).
 */
export default {
  model: 'hr_onboarding_template_tasks',
  noupdate: false,
  records: [
    // ─── STANDARD 30-60-90 ONBOARDING ────────────────────────────────────
    { xmlid: 'hronb.t_onb_pre_docs',         templateId: 'ref:hronb.tpl_standard_onb', code: 'pre_docs',         sequence: 10,  stage: 'pre_day_one', name: 'Send onboarding paperwork',           taskKind: 'document_request',     assigneeRule: 'hr_business_partner', offsetDays: -7, dueOffsetDays: -2, isMandatory: true,  blocksProgression: true,  notifyEmployee: true,  notifyAssignee: true, instructions: 'Send NDA, tax forms, banking info, ID copies via document request bundle.' },
    { xmlid: 'hronb.t_onb_pre_assets',       templateId: 'ref:hronb.tpl_standard_onb', code: 'pre_assets',       sequence: 20,  stage: 'pre_day_one', name: 'Order laptop + provision accounts',   taskKind: 'asset_assignment',     assigneeRule: 'it',                  offsetDays: -10, dueOffsetDays: -1, assetCategoryCode: 'laptop', isMandatory: true, blocksProgression: true,  notifyAssignee: true },
    { xmlid: 'hronb.t_onb_pre_access',       templateId: 'ref:hronb.tpl_standard_onb', code: 'pre_access',       sequence: 30,  stage: 'pre_day_one', name: 'Provision SSO + core app access',     taskKind: 'access_provision',     assigneeRule: 'it',                  offsetDays: -3,  dueOffsetDays: 0,  accessRoleCode: 'standard_employee', isMandatory: true, blocksProgression: true, notifyAssignee: true },
    { xmlid: 'hronb.t_onb_pre_welcome',      templateId: 'ref:hronb.tpl_standard_onb', code: 'pre_welcome',      sequence: 40,  stage: 'pre_day_one', name: 'Send welcome email + first-day plan', taskKind: 'introduction',        assigneeRule: 'manager',             offsetDays: -3,  dueOffsetDays: 0,  isMandatory: true,  notifyEmployee: true },
    { xmlid: 'hronb.t_onb_pre_buddy',        templateId: 'ref:hronb.tpl_standard_onb', code: 'pre_buddy',        sequence: 50,  stage: 'pre_day_one', name: 'Assign onboarding buddy',             taskKind: 'manual_task',         assigneeRule: 'manager',             offsetDays: -7,  dueOffsetDays: -2, isMandatory: true },

    // Day 1
    { xmlid: 'hronb.t_onb_d1_orientation',   templateId: 'ref:hronb.tpl_standard_onb', code: 'd1_orientation',   sequence: 100, stage: 'day_one', name: 'Company orientation session',         taskKind: 'orientation',         assigneeRule: 'hr_business_partner', offsetDays: 0,   dueOffsetDays: 0,  estimatedMinutes: 90, isMandatory: true, notifyEmployee: true },
    { xmlid: 'hronb.t_onb_d1_policy_ack',    templateId: 'ref:hronb.tpl_standard_onb', code: 'd1_policy_ack',    sequence: 110, stage: 'day_one', name: 'Acknowledge company policies',        taskKind: 'policy_acknowledgement', assigneeRule: 'employee_self',    offsetDays: 0,   dueOffsetDays: 1,  isMandatory: true, blocksProgression: true },
    { xmlid: 'hronb.t_onb_d1_handover',      templateId: 'ref:hronb.tpl_standard_onb', code: 'd1_handover',      sequence: 120, stage: 'day_one', name: 'Hand over laptop + welcome kit',      taskKind: 'asset_assignment',    assigneeRule: 'it',                  offsetDays: 0,   dueOffsetDays: 0,  isMandatory: true },
    { xmlid: 'hronb.t_onb_d1_mgr_intro',     templateId: 'ref:hronb.tpl_standard_onb', code: 'd1_mgr_intro',     sequence: 130, stage: 'day_one', name: 'First 1:1 with manager',              taskKind: 'meeting_schedule',    assigneeRule: 'manager',             offsetDays: 0,   dueOffsetDays: 1,  estimatedMinutes: 60, isMandatory: true },
    { xmlid: 'hronb.t_onb_d1_team_intro',    templateId: 'ref:hronb.tpl_standard_onb', code: 'd1_team_intro',    sequence: 140, stage: 'day_one', name: 'Team intros + meet the buddy',        taskKind: 'introduction',        assigneeRule: 'buddy',               offsetDays: 0,   dueOffsetDays: 2,  estimatedMinutes: 60 },

    // First week
    { xmlid: 'hronb.t_onb_w1_compliance',    templateId: 'ref:hronb.tpl_standard_onb', code: 'w1_compliance',    sequence: 200, stage: 'first_week', name: 'Complete mandatory compliance training', taskKind: 'training_enrollment',courseCode: 'COMPLIANCE_BASICS', assigneeRule: 'employee_self', offsetDays: 1, dueOffsetDays: 7, estimatedMinutes: 60, isMandatory: true, blocksProgression: true },
    { xmlid: 'hronb.t_onb_w1_security',      templateId: 'ref:hronb.tpl_standard_onb', code: 'w1_security',      sequence: 210, stage: 'first_week', name: 'Information security training',          taskKind: 'training_enrollment',courseCode: 'SECURITY_AWARENESS', assigneeRule: 'employee_self', offsetDays: 1, dueOffsetDays: 7, estimatedMinutes: 45, isMandatory: true, blocksProgression: true },
    { xmlid: 'hronb.t_onb_w1_product',       templateId: 'ref:hronb.tpl_standard_onb', code: 'w1_product',       sequence: 220, stage: 'first_week', name: 'Product overview deep-dive',             taskKind: 'training_enrollment',courseCode: 'PRODUCT_101',       assigneeRule: 'employee_self', offsetDays: 1, dueOffsetDays: 14, estimatedMinutes: 120 },
    { xmlid: 'hronb.t_onb_w1_eod',           templateId: 'ref:hronb.tpl_standard_onb', code: 'w1_eod',           sequence: 230, stage: 'first_week', name: 'End-of-week 1:1 with manager',           taskKind: 'meeting_schedule',  assigneeRule: 'manager',             offsetDays: 4,   dueOffsetDays: 7,  isMandatory: true },

    // First month
    { xmlid: 'hronb.t_onb_m1_goals',         templateId: 'ref:hronb.tpl_standard_onb', code: 'm1_goals',         sequence: 300, stage: 'first_month', name: 'Set first 90-day goals',               taskKind: 'goal_setting',       assigneeRule: 'manager',             offsetDays: 14,  dueOffsetDays: 30, isMandatory: true, blocksProgression: true },
    { xmlid: 'hronb.t_onb_m1_30day_survey',  templateId: 'ref:hronb.tpl_standard_onb', code: 'm1_30day_survey',  sequence: 310, stage: 'first_month', name: '30-day onboarding survey',             taskKind: 'survey',             assigneeRule: 'employee_self',       offsetDays: 28,  dueOffsetDays: 33, estimatedMinutes: 10 },
    { xmlid: 'hronb.t_onb_m1_skip',          templateId: 'ref:hronb.tpl_standard_onb', code: 'm1_skip',          sequence: 320, stage: 'first_month', name: 'Skip-level introduction',              taskKind: 'meeting_schedule',  assigneeRule: 'skip_manager',        offsetDays: 21,  dueOffsetDays: 35, estimatedMinutes: 30 },

    // Probation review
    { xmlid: 'hronb.t_onb_pr_review',        templateId: 'ref:hronb.tpl_standard_onb', code: 'pr_review',        sequence: 400, stage: 'probation', name: '90-day probation review',                taskKind: 'meeting_schedule',  assigneeRule: 'manager',             offsetDays: 80,  dueOffsetDays: 90, isMandatory: true, blocksProgression: true },
    { xmlid: 'hronb.t_onb_pr_hr',            templateId: 'ref:hronb.tpl_standard_onb', code: 'pr_hr',            sequence: 410, stage: 'probation', name: 'HRBP confirmation check-in',             taskKind: 'meeting_schedule',  assigneeRule: 'hr_business_partner', offsetDays: 80,  dueOffsetDays: 90, isMandatory: true },

    // ─── INTERN 60-DAY ─────────────────────────────────────────────────
    { xmlid: 'hronb.t_intern_pre_docs',      templateId: 'ref:hronb.tpl_intern_onb',   code: 'pre_docs',         sequence: 10,  stage: 'pre_day_one', name: 'Intern paperwork',                    taskKind: 'document_request',    assigneeRule: 'hr_business_partner', offsetDays: -3,  dueOffsetDays: -1, isMandatory: true, blocksProgression: true },
    { xmlid: 'hronb.t_intern_d1_welcome',    templateId: 'ref:hronb.tpl_intern_onb',   code: 'd1_welcome',       sequence: 100, stage: 'day_one', name: 'Welcome + buddy introduction',          taskKind: 'introduction',       assigneeRule: 'buddy',               offsetDays: 0,   dueOffsetDays: 1,  isMandatory: true },
    { xmlid: 'hronb.t_intern_w1_proj',       templateId: 'ref:hronb.tpl_intern_onb',   code: 'w1_proj',          sequence: 200, stage: 'first_week', name: 'Intern project brief',                 taskKind: 'goal_setting',       assigneeRule: 'manager',             offsetDays: 3,   dueOffsetDays: 7,  isMandatory: true },
    { xmlid: 'hronb.t_intern_m1_midpt',      templateId: 'ref:hronb.tpl_intern_onb',   code: 'm1_midpt',         sequence: 300, stage: 'first_month', name: 'Mid-internship review',               taskKind: 'meeting_schedule',  assigneeRule: 'manager',             offsetDays: 28,  dueOffsetDays: 32, isMandatory: true },
    { xmlid: 'hronb.t_intern_final',         templateId: 'ref:hronb.tpl_intern_onb',   code: 'final',            sequence: 400, stage: 'probation', name: 'Final intern presentation + feedback',  taskKind: 'meeting_schedule',  assigneeRule: 'manager',             offsetDays: 55,  dueOffsetDays: 60, isMandatory: true, blocksProgression: true },

    // ─── STANDARD OFFBOARDING ──────────────────────────────────────────
    { xmlid: 'hronb.t_off_kt_plan',          templateId: 'ref:hronb.tpl_standard_off', code: 'kt_plan',          sequence: 10,  stage: 'last_week', name: 'Knowledge transfer plan',                taskKind: 'manual_task',       assigneeRule: 'manager',             offsetDays: 0,   dueOffsetDays: 7,  isMandatory: true, blocksProgression: true },
    { xmlid: 'hronb.t_off_assets_return',    templateId: 'ref:hronb.tpl_standard_off', code: 'assets_return',    sequence: 20,  stage: 'last_week', name: 'Return company assets',                  taskKind: 'asset_assignment',  assigneeRule: 'employee_self',       offsetDays: 0,   dueOffsetDays: 10, isMandatory: true, blocksProgression: true },
    { xmlid: 'hronb.t_off_access_revoke',    templateId: 'ref:hronb.tpl_standard_off', code: 'access_revoke',    sequence: 30,  stage: 'last_day', name: 'Revoke all system access',                taskKind: 'access_provision',  assigneeRule: 'security',            offsetDays: 10,  dueOffsetDays: 10, isMandatory: true },
    { xmlid: 'hronb.t_off_exit_interview',   templateId: 'ref:hronb.tpl_standard_off', code: 'exit_interview',   sequence: 40,  stage: 'last_week', name: 'Conduct exit interview',                 taskKind: 'meeting_schedule',  assigneeRule: 'hr_business_partner', offsetDays: 5,   dueOffsetDays: 10, isMandatory: true },
    { xmlid: 'hronb.t_off_fnf',              templateId: 'ref:hronb.tpl_standard_off', code: 'fnf',              sequence: 50,  stage: 'post_exit', name: 'Compute and pay FNF settlement',          taskKind: 'manual_task',       assigneeRule: 'finance',             offsetDays: 10,  dueOffsetDays: 30, isMandatory: true },
    { xmlid: 'hronb.t_off_relieving',        templateId: 'ref:hronb.tpl_standard_off', code: 'relieving',        sequence: 60,  stage: 'post_exit', name: 'Issue relieving + experience letters',     taskKind: 'document_issue',    assigneeRule: 'hr_business_partner', offsetDays: 10,  dueOffsetDays: 21, isMandatory: true },
  ],
}
