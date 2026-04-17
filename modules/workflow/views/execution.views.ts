export const executionViews = [
  {
    id: 'workflow_execution.list', name: 'Executions', model: 'WorkflowExecution', type: 'list', module: 'workflow', is_default: true,
    definition: {
      id: 'workflow_execution.list', name: 'Executions', type: 'list', model: 'WorkflowExecution',
      search: true, create: false, edit: false, delete: true,
      fields: {
        workflowId: { type: 'many2one', string: 'Workflow', relation: 'workflow_workflows' },
        status: { type: 'selection', string: 'Status', selection: [['pending','Pending'],['running','Running'],['success','Success'],['failed','Failed'],['cancelled','Cancelled'],['waiting','Waiting']] },
        triggeredBy: { type: 'selection', string: 'Trigger', selection: [['manual','Manual'],['schedule','Schedule'],['webhook','Webhook'],['model_event','Model Event'],['mcp_tool','MCP Tool'],['sub_workflow','Sub-workflow'],['retry','Retry']] },
        startedAt: { type: 'datetime', string: 'Started' },
        completedAt: { type: 'datetime', string: 'Completed' },
        duration: { type: 'integer', string: 'Duration (ms)' },
        errorMessage: { type: 'text', string: 'Error' },
      },
      filters: [
        { id: 'all', name: 'All', domain: [], default: true },
        { id: 'failed', name: 'Failed', domain: [['status','=','failed']] },
        { id: 'success', name: 'Success', domain: [['status','=','success']] },
        { id: 'running', name: 'Running', domain: [['status','in',['running','pending']]] },
        { id: 'waiting', name: 'Waiting', domain: [['status','=','waiting']] },
      ],
      actions: ['cancel', 'retry'],
      orderBy: ['-startedAt'], limit: 50,
    }
  },
  {
    id: 'workflow_execution.form', name: 'Execution Details', model: 'WorkflowExecution', type: 'form', module: 'workflow', is_default: true,
    definition: {
      id: 'workflow_execution.form', name: 'Execution Details', type: 'form', model: 'WorkflowExecution', edit: false,
      fields: {
        workflowId: { type: 'many2one', string: 'Workflow', relation: 'workflow_workflows' },
        status: { type: 'selection', string: 'Status', selection: [['pending','Pending'],['running','Running'],['success','Success'],['failed','Failed'],['cancelled','Cancelled'],['waiting','Waiting']] },
        triggeredBy: { type: 'selection', string: 'Trigger', selection: [['manual','Manual'],['schedule','Schedule'],['webhook','Webhook'],['model_event','Model Event'],['mcp_tool','MCP Tool'],['sub_workflow','Sub-workflow'],['retry','Retry']] },
        inputData: { type: 'json', string: 'Input Data' },
        outputData: { type: 'json', string: 'Output Data' },
        startedAt: { type: 'datetime', string: 'Started' },
        completedAt: { type: 'datetime', string: 'Completed' },
        duration: { type: 'integer', string: 'Duration (ms)' },
        errorMessage: { type: 'text', string: 'Error' },
        errorNodeId: { type: 'string', string: 'Error Node' },
      },
      actions: ['cancel', 'retry'],
      layout: {
        header: [{ columns: 2, fields: ['workflowId', 'status', 'triggeredBy', 'duration'] }],
        tabs: [
          { name: 'Data', groups: [
            { string: 'Input', columns: 1, fields: ['inputData'] },
            { string: 'Output', columns: 1, fields: ['outputData'] },
          ]},
          { name: 'Timing', groups: [
            { columns: 2, fields: ['startedAt', 'completedAt'] },
          ]},
          { name: 'Error', groups: [
            { columns: 1, fields: ['errorNodeId', 'errorMessage'] },
          ]},
        ],
      },
    }
  },
]
