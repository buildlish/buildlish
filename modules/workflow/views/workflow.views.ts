export const workflowViews = [
  {
    id: 'workflow.list', name: 'Workflows', model: 'Workflow', type: 'list', module: 'workflow', is_default: true,
    definition: {
      id: 'workflow.list', name: 'Workflows', type: 'list', model: 'Workflow',
      search: true, create: true, edit: true, delete: true,
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        triggerType: { type: 'selection', string: 'Trigger', selection: [['manual','Manual'],['schedule','Schedule'],['webhook','Webhook'],['model_event','Model Event'],['mcp_tool','MCP Tool']] },
        status: { type: 'selection', string: 'Status', selection: [['draft','Draft'],['active','Active'],['inactive','Inactive'],['error','Error']] },
        mcpEnabled: { type: 'boolean', string: 'MCP' },
        executionCount: { type: 'integer', string: 'Runs' },
        failCount: { type: 'integer', string: 'Failures' },
        lastExecutedAt: { type: 'datetime', string: 'Last Run' },
        lastExecutionStatus: { type: 'string', string: 'Last Status' },
      },
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'draft', name: 'Draft', domain: [['status','=','draft']] },
        { id: 'mcp', name: 'MCP Enabled', domain: [['mcpEnabled','=',true]] },
        { id: 'all', name: 'All', domain: [] },
      ],
      actions: ['activate', 'deactivate', 'execute'],
      orderBy: ['name'], limit: 50,
    }
  },
  {
    id: 'workflow.form', name: 'Workflow', model: 'Workflow', type: 'form', module: 'workflow', is_default: true,
    definition: {
      id: 'workflow.form', name: 'Workflow', type: 'form', model: 'Workflow', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        status: { type: 'selection', string: 'Status', selection: [['draft','Draft'],['active','Active'],['inactive','Inactive'],['error','Error']] },
        triggerType: { type: 'selection', string: 'Trigger Type', required: true, selection: [['manual','Manual'],['schedule','Schedule'],['webhook','Webhook'],['model_event','Model Event'],['mcp_tool','MCP Tool']] },
        triggerConfig: { type: 'json', string: 'Trigger Config' },
        nodes: { type: 'json', string: 'Nodes (DAG)' },
        edges: { type: 'json', string: 'Edges (DAG)' },
        tags: { type: 'json', string: 'Tags' },
        mcpEnabled: { type: 'boolean', string: 'Expose as MCP Tool' },
        mcpToolName: { type: 'string', string: 'MCP Tool Name' },
        mcpDescription: { type: 'text', string: 'MCP Description' },
        mcpInputSchema: { type: 'json', string: 'MCP Input Schema' },
        settings: { type: 'json', string: 'Settings' },
        lastExecutedAt: { type: 'datetime', string: 'Last Run', readonly: true },
        lastExecutionStatus: { type: 'string', string: 'Last Status', readonly: true },
        executionCount: { type: 'integer', string: 'Total Runs', readonly: true },
        failCount: { type: 'integer', string: 'Failures', readonly: true },
      },
      actions: ['activate', 'deactivate', 'execute'],
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'status', 'triggerType'] }
        ],
        tabs: [
          { name: 'Definition', groups: [
            { string: 'Trigger', columns: 1, fields: ['triggerConfig'] },
            { string: 'Workflow DAG', columns: 1, fields: ['nodes', 'edges'] },
          ]},
          { name: 'MCP Integration', groups: [
            { string: 'MCP Settings', columns: 2, fields: ['mcpEnabled', 'mcpToolName', 'mcpDescription', 'mcpInputSchema'] },
          ]},
          { name: 'Settings', groups: [
            { columns: 2, fields: ['tags', 'settings'] },
            { string: 'Description', columns: 1, fields: ['description'] },
          ]},
          { name: 'Stats', groups: [
            { columns: 2, fields: ['lastExecutedAt', 'lastExecutionStatus', 'executionCount', 'failCount'] },
          ]},
        ],
      },
    }
  },
]
