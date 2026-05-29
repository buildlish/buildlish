export default {
  model: 'workflow_workflows',
  noupdate: true,
  records: [
    // ── Welcome email — original demo, kept for backwards compat ────
    {
      xmlid: 'wf_demo_welcome_email',
      name: 'Welcome Email on User Create',
      code: 'welcome_email',
      description: 'Sends a welcome email when a new user is created',
      triggerType: 'model_event',
      triggerConfig: { model: 'users', event: 'afterCreate' },
      status: 'draft',
      mcpEnabled: true,
      mcpToolName: 'wf_welcome_email',
      mcpDescription: 'Send welcome email to a new user',
      nodes: [
        { id: 'trigger', type: 'model_event_trigger', name: 'User Created', position: { x: 100, y: 200 }, parameters: { model: 'users', event: 'afterCreate' } },
        { id: 'set_fields', type: 'set_fields', name: 'Prepare Email', position: { x: 350, y: 200 }, parameters: { fields: { to: '{{trigger.data.email}}', subject: 'Welcome to Buildlish!', body: 'Hello {{trigger.data.firstName}}, your account is ready.' } } },
        { id: 'send_email', type: 'send_email', name: 'Send Email', position: { x: 600, y: 200 }, parameters: { to: '{{nodes.set_fields.output.to}}', subject: '{{nodes.set_fields.output.subject}}', body: '{{nodes.set_fields.output.body}}' } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'set_fields' },
        { id: 'e2', source: 'set_fields', target: 'send_email' },
      ],
    },

    // ── Multi-level expense approval ────────────────────────────────
    // Manual trigger; expects {expenseReportId, amount, ownerId}.
    // Manager → CFO (only if amount > 10,000) → mark approved.
    {
      xmlid: 'wf_demo_expense_approval',
      name: 'Expense report approval',
      code: 'expense_approval',
      description: 'Multi-level expense report approval. Manager required; CFO required if amount > $10k. Escalates after 24h.',
      triggerType: 'manual',
      triggerConfig: {
        parameters: {
          expenseReportId: { type: 'string', required: true },
          amount: { type: 'number', required: true },
          ownerId: { type: 'string', required: true },
        },
      },
      status: 'draft',
      nodes: [
        {
          id: 'trigger', type: 'manual_trigger', name: 'Submit expense', position: { x: 80, y: 200 },
          parameters: {},
        },
        {
          id: 'audit_start', type: 'write_audit', name: 'Log submission', position: { x: 280, y: 200 },
          parameters: {
            eventType: 'workflow_started',
            subjectModel: 'ExpenseReport',
            subjectId: '{{trigger.expenseReportId}}',
            note: 'Expense report submitted for approval',
            chatterBody: 'Expense report submitted to workflow `expense_approval`',
          },
        },
        {
          id: 'manager_approval', type: 'request_approval', name: 'Manager approval', position: { x: 480, y: 200 },
          parameters: {
            subjectModel: 'ExpenseReport',
            subjectId: '{{trigger.expenseReportId}}',
            subjectDisplay: 'Expense report for review',
            level: 1,
            mode: 'first_response',
            approverRule: { type: 'manager_chain', startFrom: '{{trigger.ownerId}}', maxLevels: 1 },
            dueAfterHours: 24,
          },
        },
        {
          id: 'check_amount', type: 'if', name: 'Needs CFO?', position: { x: 720, y: 200 },
          parameters: {
            conditions: [{ field: 'trigger.amount', operator: '>', value: 10000 }],
            combinator: 'AND',
          },
        },
        {
          id: 'cfo_approval', type: 'request_approval', name: 'CFO approval', position: { x: 960, y: 100 },
          parameters: {
            subjectModel: 'ExpenseReport',
            subjectId: '{{trigger.expenseReportId}}',
            subjectDisplay: 'High-value expense report',
            level: 2,
            mode: 'first_response',
            approverRule: { type: 'role', role: 'cfo' },
            dueAfterHours: 48,
          },
        },
        {
          id: 'mark_approved', type: 'transition_state', name: 'Approve report', position: { x: 1200, y: 200 },
          parameters: {
            model: 'ExpenseReport',
            recordIdFrom: '{{trigger.expenseReportId}}',
            field: 'state',
            to: 'approved',
            reason: 'All approvers signed off',
          },
        },
        {
          id: 'mark_rejected', type: 'transition_state', name: 'Reject report', position: { x: 720, y: 380 },
          parameters: {
            model: 'ExpenseReport',
            recordIdFrom: '{{trigger.expenseReportId}}',
            field: 'state',
            to: 'rejected',
            reason: 'Rejected by approver',
          },
        },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'audit_start' },
        { id: 'e2', source: 'audit_start', target: 'manager_approval' },
        { id: 'e3', source: 'manager_approval', sourceHandle: 'approved', target: 'check_amount' },
        { id: 'e4', source: 'manager_approval', sourceHandle: 'rejected', target: 'mark_rejected' },
        { id: 'e5', source: 'check_amount', sourceHandle: 'true', target: 'cfo_approval' },
        { id: 'e6', source: 'check_amount', sourceHandle: 'false', target: 'mark_approved' },
        { id: 'e7', source: 'cfo_approval', sourceHandle: 'approved', target: 'mark_approved' },
        { id: 'e8', source: 'cfo_approval', sourceHandle: 'rejected', target: 'mark_rejected' },
      ],
    },

    // ── Lead qualification + AI agent ──────────────────────────────
    {
      xmlid: 'wf_demo_lead_qualification',
      name: 'Lead qualification with AI',
      code: 'lead_qualification',
      description: 'On lead create, AI agent qualifies; if amount > 5k, manager of owner approves before moving to "qualified".',
      triggerType: 'model_event',
      triggerConfig: { model: 'crm_leads', event: 'afterCreate' },
      status: 'draft',
      nodes: [
        {
          id: 'trigger', type: 'model_event_trigger', name: 'New lead', position: { x: 80, y: 200 },
          parameters: { model: 'crm_leads', event: 'afterCreate' },
        },
        {
          id: 'qualify', type: 'run_skill', name: 'Qualify lead (AI)', position: { x: 320, y: 200 },
          parameters: {
            skillCode: 'crm.lead_qualification',
            subjectModel: 'CrmLead',
            subjectId: '{{trigger.data.id}}',
            prompt: 'Classify this lead as hot, warm, or cold.',
          },
        },
        {
          id: 'check_value', type: 'if', name: 'Needs approval?', position: { x: 560, y: 200 },
          parameters: {
            conditions: [{ field: 'trigger.data.expectedRevenue', operator: '>', value: 5000 }],
            combinator: 'AND',
          },
        },
        {
          id: 'manager_review', type: 'request_approval', name: 'Manager review', position: { x: 800, y: 100 },
          parameters: {
            subjectModel: 'CrmLead',
            subjectId: '{{trigger.data.id}}',
            subjectDisplay: 'High-value lead — confirm qualification',
            mode: 'first_response',
            approverRule: { type: 'manager_chain', startFrom: '{{trigger.data.ownerId}}', maxLevels: 1 },
            dueAfterHours: 24,
          },
        },
        {
          id: 'set_qualified', type: 'transition_state', name: 'Move to qualified', position: { x: 1040, y: 200 },
          parameters: {
            model: 'CrmLead',
            recordIdFrom: '{{trigger.data.id}}',
            field: 'stage',
            to: 'qualified',
          },
        },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'qualify' },
        { id: 'e2', source: 'qualify', target: 'check_value' },
        { id: 'e3', source: 'check_value', sourceHandle: 'true', target: 'manager_review' },
        { id: 'e4', source: 'check_value', sourceHandle: 'false', target: 'set_qualified' },
        { id: 'e5', source: 'manager_review', sourceHandle: 'approved', target: 'set_qualified' },
      ],
    },
  ],
}

export const seedWorkflowDemo = async () => {
  // Demo data seeded by ModuleLoader from manifest.json
}
