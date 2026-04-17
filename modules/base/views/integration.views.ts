export const integrationViews = [
  // ── Integration List ──
  {
    id: 'integration.list', name: 'Integrations', model: 'Integration', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'integration.list', name: 'Integrations', type: 'list', model: 'Integration',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        providerType: { type: 'selection', string: 'Provider Type' },
        category: { type: 'selection', string: 'Category' },
        authType: { type: 'selection', string: 'Auth Type' },
        status: { type: 'selection', string: 'Status', widget: 'badge' },
        lastSyncAt: { type: 'timestamptz', string: 'Last Sync' },
      },
      search: true, create: true, edit: true, delete: true, export: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status', '=', 'active']], default: true },
        { id: 'testing', name: 'Testing', domain: [['status', '=', 'testing']] },
        { id: 'error', name: 'Errors', domain: [['status', '=', 'error']] },
        { id: 'disabled', name: 'Disabled', domain: [['status', '=', 'disabled']] },
        { id: 'all', name: 'All Integrations', domain: [] },
      ],
      groupBy: ['category', 'providerType', 'status'],
      orderBy: ['-createdAt'], limit: 20,
    }
  },

  // ── Integration Form ──
  {
    id: 'integration.form', name: 'Integration', model: 'Integration', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'integration.form', name: 'Integration', type: 'form', model: 'Integration', edit: true,
      statusBar: {
        field: 'status',
        states: [
          { value: 'draft', label: 'Draft', color: '#6b7280' },
          { value: 'testing', label: 'Testing', color: '#f59e0b' },
          { value: 'active', label: 'Active', color: '#10b981' },
          { value: 'error', label: 'Error', color: '#ef4444' },
          { value: 'disabled', label: 'Disabled', color: '#9ca3af' },
        ]
      },
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        providerType: { type: 'selection', string: 'Provider Type', required: true },
        category: { type: 'selection', string: 'Category' },
        icon: { type: 'string', string: 'Icon' },
        color: { type: 'string', string: 'Color', widget: 'color' },
        description: { type: 'text', string: 'Description' },
        documentation: { type: 'text', string: 'Documentation URL' },

        // Connection
        authType: { type: 'selection', string: 'Auth Type' },
        config: { type: 'json', string: 'Configuration', widget: 'json' },

        // Field Mapping
        fieldMapping: { type: 'json', string: 'Field Mapping', widget: 'json' },

        // Sync
        syncEnabled: { type: 'boolean', string: 'Sync Enabled' },
        syncDirection: { type: 'selection', string: 'Sync Direction' },
        syncSchedule: { type: 'string', string: 'Sync Schedule (cron)' },
        lastSyncAt: { type: 'timestamptz', string: 'Last Sync', readonly: true },

        // Status
        status: { type: 'selection', string: 'Status', readonly: true },
        lastError: { type: 'text', string: 'Last Error', readonly: true },

        // Logs (one2many)
        integrationLogs: {
          type: 'one2many',
          string: 'Logs',
          relation: 'IntegrationLog',
          foreignKey: 'integrationId',
          fields: {
            operation: { type: 'selection', string: 'Operation' },
            status: { type: 'selection', string: 'Status' },
            recordsProcessed: { type: 'integer', string: 'Processed' },
            recordsCreated: { type: 'integer', string: 'Created' },
            recordsUpdated: { type: 'integer', string: 'Updated' },
            recordsFailed: { type: 'integer', string: 'Failed' },
            duration: { type: 'integer', string: 'Duration (ms)' },
            errorMessage: { type: 'text', string: 'Error' },
            createdAt: { type: 'timestamptz', string: 'Date' },
          },
          readonly: true,
        },
      },
      layout: {
        header: [
          { columns: 3, fields: ['name', 'code', 'status'] }
        ],
        tabs: [
          {
            name: 'General',
            groups: [
              { string: 'Identity', columns: 3, fields: ['providerType', 'category', 'authType'] },
              { string: 'Appearance', columns: 2, fields: ['icon', 'color'] },
              { string: 'Info', columns: 1, fields: ['description', 'documentation'] },
            ]
          },
          {
            name: 'Connection',
            groups: [
              { string: 'Authentication', columns: 1, fields: ['authType'] },
              { string: 'Configuration', columns: 1, fields: ['config'] },
            ]
          },
          {
            name: 'Field Mapping',
            groups: [
              { string: 'Mapping', columns: 1, fields: ['fieldMapping'] },
            ]
          },
          {
            name: 'Sync',
            groups: [
              { string: 'Sync Settings', columns: 3, fields: ['syncEnabled', 'syncDirection', 'syncSchedule'] },
              { string: 'Sync Status', columns: 2, fields: ['lastSyncAt', 'lastError'] },
            ]
          },
          {
            name: 'Logs',
            groups: [
              { string: 'Integration Logs', columns: 1, fields: ['integrationLogs'] },
            ]
          },
        ],
      },
    }
  },

  // ── IntegrationLog List ──
  {
    id: 'integrationlog.list', name: 'Integration Logs', model: 'IntegrationLog', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'integrationlog.list', name: 'Integration Logs', type: 'list', model: 'IntegrationLog',
      fields: {
        integrationId: { type: 'many2one', string: 'Integration', relation: 'Integration' },
        operation: { type: 'selection', string: 'Operation' },
        status: { type: 'selection', string: 'Status', widget: 'badge' },
        recordsProcessed: { type: 'integer', string: 'Processed' },
        recordsCreated: { type: 'integer', string: 'Created' },
        recordsUpdated: { type: 'integer', string: 'Updated' },
        recordsFailed: { type: 'integer', string: 'Failed' },
        duration: { type: 'integer', string: 'Duration (ms)' },
        errorMessage: { type: 'text', string: 'Error' },
        createdAt: { type: 'timestamptz', string: 'Date' },
      },
      search: true, create: false, edit: false, delete: false, export: true,
      filters: [
        { id: 'all', name: 'All Logs', domain: [], default: true },
        { id: 'success', name: 'Success', domain: [['status', '=', 'success']] },
        { id: 'failed', name: 'Failed', domain: [['status', '=', 'failed']] },
        { id: 'partial', name: 'Partial', domain: [['status', '=', 'partial']] },
      ],
      groupBy: ['operation', 'status', 'integrationId'],
      orderBy: ['-createdAt'], limit: 50,
    }
  },

  // ── IntegrationLog Form ──
  {
    id: 'integrationlog.form', name: 'Integration Log', model: 'IntegrationLog', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'integrationlog.form', name: 'Integration Log', type: 'form', model: 'IntegrationLog', edit: false,
      fields: {
        integrationId: { type: 'many2one', string: 'Integration', relation: 'Integration', readonly: true },
        operation: { type: 'selection', string: 'Operation', readonly: true },
        status: { type: 'selection', string: 'Status', readonly: true },
        recordsProcessed: { type: 'integer', string: 'Records Processed', readonly: true },
        recordsCreated: { type: 'integer', string: 'Records Created', readonly: true },
        recordsUpdated: { type: 'integer', string: 'Records Updated', readonly: true },
        recordsFailed: { type: 'integer', string: 'Records Failed', readonly: true },
        duration: { type: 'integer', string: 'Duration (ms)', readonly: true },
        request: { type: 'json', string: 'Request', widget: 'json', readonly: true },
        response: { type: 'json', string: 'Response', widget: 'json', readonly: true },
        errorMessage: { type: 'text', string: 'Error Message', readonly: true },
        metadata: { type: 'json', string: 'Metadata', widget: 'json', readonly: true },
        createdAt: { type: 'timestamptz', string: 'Date', readonly: true },
      },
      layout: {
        header: [
          { columns: 3, fields: ['integrationId', 'operation', 'status'] }
        ],
        tabs: [
          {
            name: 'Summary',
            groups: [
              { string: 'Record Counts', columns: 4, fields: ['recordsProcessed', 'recordsCreated', 'recordsUpdated', 'recordsFailed'] },
              { string: 'Timing', columns: 2, fields: ['duration', 'createdAt'] },
              { string: 'Error', columns: 1, fields: ['errorMessage'] },
            ]
          },
          {
            name: 'Request / Response',
            groups: [
              { string: 'Request', columns: 1, fields: ['request'] },
              { string: 'Response', columns: 1, fields: ['response'] },
            ]
          },
          {
            name: 'Metadata',
            groups: [
              { string: 'Additional Data', columns: 1, fields: ['metadata'] },
            ]
          },
        ],
      },
    }
  },
]
