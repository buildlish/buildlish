export const billingAccountViews = [
  {
    id: 'billing_account.list', name: 'Billing accounts', model: 'BillingAccount', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'billing_account.list', name: 'Billing accounts', type: 'list', model: 'BillingAccount',
      search: true, create: true, edit: true, delete: true,
      orderBy: ['companyName'],
      fields: {
        workspaceId:   { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces' },
        companyName:   { type: 'string',   string: 'Company' },
        billingEmail:  { type: 'string',   string: 'Email' },
        country:       { type: 'string',   string: 'Country' },
        currency:      { type: 'string',   string: 'Currency' },
        provider:      { type: 'enum',     string: 'Provider' },
        delinquent:    { type: 'boolean',  string: 'Delinquent' },
      },
    },
  },
]

export const subscriptionViews = [
  {
    id: 'subscription.list', name: 'Subscriptions', model: 'Subscription', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'subscription.list', name: 'Subscriptions', type: 'list', model: 'Subscription',
      search: true, create: true, edit: true, delete: false,
      orderBy: ['currentPeriodEnd'],
      fields: {
        workspaceId:        { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces' },
        plan:               { type: 'enum',     string: 'Plan' },
        status:             { type: 'enum',     string: 'Status' },
        interval:           { type: 'enum',     string: 'Interval' },
        unitAmount:         { type: 'decimal',  string: 'Amount' },
        currency:           { type: 'string',   string: 'Currency' },
        currentPeriodEnd:   { type: 'datetime', string: 'Period ends' },
        cancelAt:           { type: 'datetime', string: 'Cancels at' },
      },
      filters: [
        { id: 'active',   name: 'Active',   domain: [['status', '=', 'active']] },
        { id: 'trialing', name: 'Trialing', domain: [['status', '=', 'trialing']] },
        { id: 'past_due', name: 'Past due', domain: [['status', '=', 'past_due']] },
      ],
    },
  },
]

export const usageRecordViews = [
  {
    id: 'usage_record.list', name: 'Usage', model: 'UsageRecord', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'usage_record.list', name: 'Usage', type: 'list', model: 'UsageRecord',
      search: true, create: false, edit: false, delete: false,
      orderBy: ['periodStart'],
      fields: {
        workspaceId:   { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces' },
        environmentId: { type: 'many2one', string: 'Environment', reference: 'platform_environments' },
        metric:        { type: 'string',   string: 'Metric' },
        quantity:      { type: 'decimal',  string: 'Qty' },
        unit:          { type: 'string',   string: 'Unit' },
        periodStart:   { type: 'datetime', string: 'Period start' },
        periodEnd:     { type: 'datetime', string: 'Period end' },
      },
    },
  },
]

export const auditEventViews = [
  {
    id: 'audit_event.list', name: 'Activity', model: 'AuditEvent', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'audit_event.list', name: 'Activity', type: 'list', model: 'AuditEvent',
      search: true, create: false, edit: false, delete: false,
      orderBy: ['createdAt'],
      fields: {
        createdAt:     { type: 'datetime', string: 'When' },
        workspaceId:   { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces' },
        environmentId: { type: 'many2one', string: 'Environment', reference: 'platform_environments' },
        actorUserId:   { type: 'many2one', string: 'Actor', reference: 'users' },
        action:        { type: 'string',   string: 'Action' },
        subjectType:   { type: 'string',   string: 'Subject' },
        summary:       { type: 'string',   string: 'Summary' },
      },
    },
  },
]
