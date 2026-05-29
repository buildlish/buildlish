/**
 * Lead views — the heart of the CRM UX.
 *   kanban    → the pipeline board (grouped by stage)
 *   list      → flat table for bulk edits and exports
 *   form      → full detail page with smart buttons and chatter
 *   calendar  → upcoming activity heatmap (groups by nextActivityAt)
 *   pivot     → revenue by stage / source / owner
 *   graph     → time-series of deals won
 */

export const crmLeadViews = [
  // ─── Kanban (default) ────────────────────────────────────────────────
  {
    id: 'crmlead.kanban',
    name: 'crm.view.pipeline',
    model: 'CrmLead',
    type: 'kanban',
    module: 'crm',
    is_default: true,
    definition: {
      id: 'crmlead.kanban',
      name: 'crm.view.pipeline',
      type: 'kanban',
      model: 'CrmLead',
      groupBy: 'stageId',
      limit: 30,
      search: true,
      create: true,
      orderBy: ['stageId', 'position', '-priority'],
      fields: {
        name:            { type: 'string',   string: 'crm.field.name' },
        type:            { type: 'enum',     string: 'crm.field.type' },
        priority:        { type: 'enum',     string: 'crm.field.priority' },
        stageId:         { type: 'many2one', string: 'crm.field.stage',    reference: 'crm_stages' },
        ownerId:         { type: 'many2one', string: 'crm.field.owner',    reference: 'users' },
        contactId:       { type: 'many2one', string: 'crm.field.contact',  reference: 'contacts' },
        companyId:       { type: 'many2one', string: 'crm.field.company',  reference: 'contacts' },
        companyName:     { type: 'string',   string: 'crm.field.company_name' },
        expectedRevenue: { type: 'decimal',  string: 'crm.field.expected_revenue' },
        probability:     { type: 'decimal',  string: 'crm.field.probability' },
        nextActivityAt:  { type: 'datetime', string: 'crm.field.next_activity' },
        nextActivityKind:{ type: 'string',   string: 'crm.field.next_activity_kind' },
        dateDeadline:    { type: 'date',     string: 'crm.field.deadline' },
        tags:            { type: 'tags',     string: 'crm.field.tags' },
        color:           { type: 'color',    string: 'crm.field.color' },
      },
      filters: [
        { id: 'my_pipeline',   name: 'crm.filter.my_pipeline',   domain: [['ownerId', '=', '{uid}']] },
        { id: 'opportunities', name: 'crm.filter.opportunities', domain: [['type', '=', 'opportunity']] },
        { id: 'leads',         name: 'crm.filter.leads',         domain: [['type', '=', 'lead']] },
        { id: 'open',          name: 'crm.filter.open',          domain: [['dateClosed', '=', null], ['isActive', '=', true]] },
        { id: 'closing_this_month', name: 'crm.filter.closing_this_month',
          domain: [['dateDeadline', '<=', '{eom}'], ['dateDeadline', '>=', '{som}']] },
        { id: 'overdue_activity', name: 'crm.filter.overdue_activity',
          domain: [['nextActivityAt', '<', '{now}']] },
        { id: 'high_priority', name: 'crm.filter.high_priority',
          domain: [['priority', 'in', ['high', 'urgent']]] },
        { id: 'won',           name: 'crm.filter.won',           domain: [['probability', '=', 100]] },
        { id: 'lost',          name: 'crm.filter.lost',
          domain: [['probability', '=', 0], ['dateClosed', '!=', null]] },
      ],
      groupable: ['stageId', 'pipelineId', 'ownerId', 'teamId', 'sourceId', 'campaignId', 'priority'],
      card: {
        header: 'name',
        subtitle: 'companyName',
        colorField: 'color',
        bodyFields: ['expectedRevenue', 'probability', 'nextActivityKind', 'dateDeadline', 'tags'],
        footer: { left: 'ownerId', right: 'priority' },
        progressField: 'probability',
      },
      columnConfig: {
        foldField: 'fold',
        sumField:  'expectedRevenue',
      },
    },
  },

  // ─── List ────────────────────────────────────────────────────────────
  {
    id: 'crmlead.list',
    name: 'crm.view.list',
    model: 'CrmLead',
    type: 'list',
    module: 'crm',
    is_default: false,
    definition: {
      id: 'crmlead.list',
      name: 'crm.view.list',
      type: 'list',
      model: 'CrmLead',
      search: true,
      create: true,
      edit: true,
      delete: true,
      orderBy: ['-createdAt'],
      fields: {
        reference:       { type: 'string',   string: 'crm.field.reference' },
        name:            { type: 'string',   string: 'crm.field.name' },
        type:            { type: 'enum',     string: 'crm.field.type' },
        priority:        { type: 'enum',     string: 'crm.field.priority' },
        stageId:         { type: 'many2one', string: 'crm.field.stage',    reference: 'crm_stages' },
        pipelineId:      { type: 'many2one', string: 'crm.field.pipeline', reference: 'crm_pipelines' },
        teamId:          { type: 'many2one', string: 'crm.field.team',     reference: 'crm_teams' },
        ownerId:         { type: 'many2one', string: 'crm.field.owner',    reference: 'users' },
        companyName:     { type: 'string',   string: 'crm.field.company_name' },
        contactName:     { type: 'string',   string: 'crm.field.contact_name' },
        email:           { type: 'email',    string: 'crm.field.email' },
        phone:           { type: 'phone',    string: 'crm.field.phone' },
        expectedRevenue: { type: 'decimal',  string: 'crm.field.expected_revenue' },
        probability:     { type: 'decimal',  string: 'crm.field.probability' },
        dateDeadline:    { type: 'date',     string: 'crm.field.deadline' },
        nextActivityAt:  { type: 'datetime', string: 'crm.field.next_activity' },
        sourceId:        { type: 'many2one', string: 'crm.field.source',   reference: 'crm_sources' },
        campaignId:      { type: 'many2one', string: 'crm.field.campaign', reference: 'crm_campaigns' },
        createdAt:       { type: 'datetime', string: 'crm.field.created_at' },
      },
      filters: [
        { id: 'my',     name: 'crm.filter.mine',         domain: [['ownerId', '=', '{uid}']] },
        // `in` requires an array; wrap the placeholder so the validator
        // sees the right shape — the runtime interpolator expands the
        // single-element array into the resolved id list at query time.
        { id: 'team',   name: 'crm.filter.my_team',      domain: [['teamId', 'in', ['{my_teams}']]] },
        { id: 'open',   name: 'crm.filter.open',         domain: [['dateClosed', '=', null]] },
        { id: 'won',    name: 'crm.filter.won',          domain: [['probability', '=', 100]] },
        { id: 'lost',   name: 'crm.filter.lost',
          domain: [['probability', '=', 0], ['dateClosed', '!=', null]] },
        { id: 'unassigned', name: 'crm.filter.unassigned', domain: [['ownerId', '=', null]] },
      ],
      bulkActions: [
        { id: 'assign_to_me', label: 'crm.action.assign_to_me', icon: 'user-check' },
        { id: 'mark_won',     label: 'crm.action.mark_won',     icon: 'trophy', color: 'success' },
        { id: 'mark_lost',    label: 'crm.action.mark_lost',    icon: 'x',      color: 'danger' },
      ],
    },
  },

  // ─── Form ────────────────────────────────────────────────────────────
  {
    id: 'crmlead.form',
    name: 'crm.view.form',
    model: 'CrmLead',
    type: 'form',
    module: 'crm',
    is_default: false,
    definition: {
      id: 'crmlead.form',
      name: 'crm.view.form',
      type: 'form',
      model: 'CrmLead',
      edit: true,
      chatter: true,
      header: {
        statusBar: {
          field: 'stageId',
          model: 'crm_stages',
          // Hide folded (won/lost) stages from the progress bar in normal view
          options: { foldField: 'fold', clickable: true },
        },
        actions: [
          // Validator requires `name`; we mirror `id` so existing handlers
          // (which look up by id) still resolve.
          { id: 'convert_to_opportunity', name: 'convert_to_opportunity',
            label: 'crm.action.convert', icon: 'sparkles',
            visible: { type: 'lead' }, color: 'primary' },
          { id: 'mark_won',  name: 'mark_won',
            label: 'crm.action.mark_won',  icon: 'trophy', color: 'success' },
          { id: 'mark_lost', name: 'mark_lost',
            label: 'crm.action.mark_lost', icon: 'x',      color: 'danger',
            promptFor: ['lostReasonId', 'lostNote'] },
          { id: 'reopen',    name: 'reopen',
            label: 'crm.action.reopen',    icon: 'rotate-ccw',
            visible: { dateClosed: { '!=': null } } },
        ],
        smartButtons: [
          { label: 'crm.smart.activities', icon: 'calendar-check',
            model: 'crm_activities', domain: [['leadId', '=', '{id}']] },
          // `invoicing` is in the manifest dependencies so this table is
          // registered before CRM validates.
          { label: 'crm.smart.invoices', icon: 'file-text',
            model: 'invoices',       domain: [['contactId', '=', '{contactId}']] },
          { label: 'crm.smart.related', icon: 'link',
            model: 'crm_leads',
            // Domain validator expects nested object form (`{ OR: [...] }`)
            // for boolean groups, not polish-prefix `'|'` tokens.
            domain: [
              ['id', '!=', '{id}'],
              { OR: [
                ['contactId', '=', '{contactId}'],
                ['companyId', '=', '{companyId}'],
              ] },
            ],
          },
        ],
      },
      fields: {
        name:            { type: 'string',   string: 'crm.field.name', required: true, widget: 'title' },
        type:            { type: 'enum',     string: 'crm.field.type',   widget: 'radio' },
        priority:        { type: 'enum',     string: 'crm.field.priority', widget: 'stars' },
        reference:       { type: 'string',   string: 'crm.field.reference', readonly: true },

        pipelineId:      { type: 'many2one', string: 'crm.field.pipeline', reference: 'crm_pipelines' },
        stageId:         { type: 'many2one', string: 'crm.field.stage',    reference: 'crm_stages',
                           domain: [['pipelineId', '=', '{pipelineId}']] },
        teamId:          { type: 'many2one', string: 'crm.field.team',     reference: 'crm_teams' },
        ownerId:         { type: 'many2one', string: 'crm.field.owner',    reference: 'users' },

        contactId:       { type: 'many2one', string: 'crm.field.contact',  reference: 'contacts',
                           domain: [['kind', '=', 'individual']] },
        companyId:       { type: 'many2one', string: 'crm.field.company',  reference: 'contacts',
                           domain: [['kind', '=', 'company']] },
        contactName:     { type: 'string',   string: 'crm.field.contact_name' },
        companyName:     { type: 'string',   string: 'crm.field.company_name' },
        jobTitle:        { type: 'string',   string: 'crm.field.job_title' },
        email:           { type: 'email',    string: 'crm.field.email' },
        phone:           { type: 'phone',    string: 'crm.field.phone' },
        mobile:          { type: 'phone',    string: 'crm.field.mobile' },
        website:         { type: 'url',      string: 'crm.field.website' },

        addressLine1:    { type: 'string',   string: 'crm.field.address1' },
        addressLine2:    { type: 'string',   string: 'crm.field.address2' },
        city:            { type: 'string',   string: 'crm.field.city' },
        state:           { type: 'string',   string: 'crm.field.state' },
        postalCode:      { type: 'string',   string: 'crm.field.postal_code' },
        countryId:       { type: 'many2one', string: 'crm.field.country',  reference: 'countries' },

        expectedRevenue:  { type: 'decimal',  string: 'crm.field.expected_revenue', widget: 'monetary' },
        recurringRevenue: { type: 'decimal',  string: 'crm.field.recurring_revenue', widget: 'monetary' },
        recurringInterval:{ type: 'enum',     string: 'crm.field.recurring_interval' },
        currencyId:       { type: 'many2one', string: 'crm.field.currency', reference: 'currencies' },
        probability:      { type: 'decimal',  string: 'crm.field.probability', widget: 'progress' },
        automatedProbability: { type: 'decimal', string: 'crm.field.auto_probability', readonly: true, widget: 'progress' },

        sourceId:        { type: 'many2one', string: 'crm.field.source',   reference: 'crm_sources' },
        campaignId:      { type: 'many2one', string: 'crm.field.campaign', reference: 'crm_campaigns' },
        medium:          { type: 'enum',     string: 'crm.field.medium' },
        referredBy:      { type: 'string',   string: 'crm.field.referred_by' },

        tags:            { type: 'tags',     string: 'crm.field.tags', reference: 'crm_tags' },
        color:           { type: 'color',    string: 'crm.field.color' },

        dateOpen:        { type: 'datetime', string: 'crm.field.date_open', readonly: true },
        dateDeadline:    { type: 'date',     string: 'crm.field.deadline' },
        dateClosed:      { type: 'datetime', string: 'crm.field.date_closed', readonly: true },
        dateLastStage:   { type: 'datetime', string: 'crm.field.date_last_stage', readonly: true },
        dateConverted:   { type: 'datetime', string: 'crm.field.date_converted', readonly: true },

        nextActivityAt:  { type: 'datetime', string: 'crm.field.next_activity', readonly: true },
        nextActivityKind:{ type: 'string',   string: 'crm.field.next_activity_kind', readonly: true },

        lostReasonId:    { type: 'many2one', string: 'crm.field.lost_reason', reference: 'crm_lost_reasons' },
        lostNote:        { type: 'text',     string: 'crm.field.lost_note' },
        wonNote:         { type: 'text',     string: 'crm.field.won_note' },

        description:     { type: 'text',     string: 'crm.field.description' },
        notes:           { type: 'text',     string: 'crm.field.notes' },

        isActive:        { type: 'boolean',  string: 'crm.field.active' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'reference', 'isActive', 'priority'] },
        ],
        tabs: [
          {
            name: 'crm.tab.summary',
            groups: [
              { string: 'crm.group.pipeline', columns: 2,
                fields: ['pipelineId', 'stageId', 'teamId', 'ownerId', 'type'] },
              { string: 'crm.group.money', columns: 2,
                fields: ['expectedRevenue', 'currencyId', 'recurringRevenue', 'recurringInterval',
                         'probability', 'dateDeadline'] },
              { string: 'crm.group.next', columns: 2,
                fields: ['nextActivityAt', 'nextActivityKind'] },
            ],
          },
          {
            name: 'crm.tab.contact',
            groups: [
              { string: 'crm.group.linked', columns: 2, fields: ['contactId', 'companyId'] },
              { string: 'crm.group.person', columns: 2,
                fields: ['contactName', 'jobTitle', 'email', 'phone', 'mobile', 'website'] },
              { string: 'crm.group.address', columns: 2,
                fields: ['addressLine1', 'addressLine2', 'city', 'state', 'postalCode', 'countryId'] },
            ],
          },
          {
            name: 'crm.tab.attribution',
            groups: [
              { columns: 2, fields: ['sourceId', 'campaignId', 'medium', 'referredBy'] },
              { columns: 1, fields: ['tags', 'color'] },
            ],
          },
          {
            name: 'crm.tab.activities',
            embeddedView: {
              model: 'CrmActivity',
              type: 'list',
              domain: [['leadId', '=', '{id}']],
              defaultValues: { leadId: '{id}' },
            },
          },
          {
            name: 'crm.tab.lifecycle',
            groups: [
              { string: 'crm.group.dates', columns: 2,
                fields: ['dateOpen', 'dateConverted', 'dateLastStage', 'dateClosed'] },
              { string: 'crm.group.outcome', columns: 2,
                fields: ['lostReasonId', 'lostNote', 'wonNote'] },
              { string: 'crm.group.scoring', columns: 2,
                fields: ['probability', 'automatedProbability'] },
            ],
          },
          {
            name: 'crm.tab.notes',
            groups: [
              { columns: 1, fields: ['description'] },
              { columns: 1, fields: ['notes'] },
            ],
          },
        ],
      },
    },
  },

  // ─── Calendar ────────────────────────────────────────────────────────
  {
    id: 'crmlead.calendar',
    name: 'crm.view.deadlines',
    model: 'CrmLead',
    type: 'calendar',
    module: 'crm',
    is_default: false,
    definition: {
      id: 'crmlead.calendar',
      name: 'crm.view.deadlines',
      type: 'calendar',
      model: 'CrmLead',
      dateField: 'dateDeadline',
      colorField: 'stageId',
      titleField: 'name',
      fields: {
        name:            { type: 'string',   string: 'crm.field.name' },
        dateDeadline:    { type: 'date',     string: 'crm.field.deadline' },
        stageId:         { type: 'many2one', string: 'crm.field.stage',   reference: 'crm_stages' },
        ownerId:         { type: 'many2one', string: 'crm.field.owner',   reference: 'users' },
        expectedRevenue: { type: 'decimal',  string: 'crm.field.expected_revenue' },
      },
    },
  },

  // ─── Pivot — revenue analysis ────────────────────────────────────────
  {
    id: 'crmlead.pivot',
    name: 'crm.view.pivot',
    model: 'CrmLead',
    type: 'pivot',
    module: 'crm',
    is_default: false,
    definition: {
      id: 'crmlead.pivot',
      name: 'crm.view.pivot',
      type: 'pivot',
      model: 'CrmLead',
      rowGroupBy:    ['stageId'],
      columnGroupBy: ['ownerId'],
      measures:      ['expectedRevenue', 'probability'],
      fields: {
        stageId:         { type: 'many2one', string: 'crm.field.stage', reference: 'crm_stages' },
        ownerId:         { type: 'many2one', string: 'crm.field.owner', reference: 'users' },
        expectedRevenue: { type: 'decimal',  string: 'crm.field.expected_revenue' },
        probability:     { type: 'decimal',  string: 'crm.field.probability' },
      },
    },
  },

  // ─── Graph — won deals over time ─────────────────────────────────────
  {
    id: 'crmlead.graph',
    name: 'crm.view.graph',
    model: 'CrmLead',
    type: 'graph',
    module: 'crm',
    is_default: false,
    definition: {
      id: 'crmlead.graph',
      name: 'crm.view.graph',
      type: 'graph',
      model: 'CrmLead',
      chartType: 'bar',
      xField: 'dateClosed',
      xFieldInterval: 'month',
      yField: 'expectedRevenue',
      groupBy: 'stageId',
      domain: [['dateClosed', '!=', null]],
      fields: {
        dateClosed:      { type: 'datetime', string: 'crm.field.date_closed' },
        expectedRevenue: { type: 'decimal',  string: 'crm.field.expected_revenue' },
        stageId:         { type: 'many2one', string: 'crm.field.stage', reference: 'crm_stages' },
      },
    },
  },
]
