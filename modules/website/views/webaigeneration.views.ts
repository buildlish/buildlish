export const webaigenerationViews = [
  {
    id: 'webaigeneration.list', name: 'AI Generations', model: 'WebAIGeneration', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webaigeneration.list', name: 'AI Generations', type: 'list', model: 'WebAIGeneration',
      fields: {
        kind: { type: 'enum', string: 'Kind', widget: 'badge' },
        prompt: { type: 'text', string: 'Prompt' },
        modelName: { type: 'string', string: 'Model' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        totalTokens: { type: 'integer', string: 'Tokens' },
        costUsd: { type: 'decimal', string: 'Cost' },
        latencyMs: { type: 'integer', string: 'Latency (ms)' },
        pageId: { type: 'many2one', string: 'Page', relation: 'web_pages' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        createdAt: { type: 'datetime', string: 'When' },
      },
      search: true, create: false, edit: false, delete: true,
      filters: [
        { id: 'accepted', name: 'Accepted', domain: [['status','=','accepted']] },
        { id: 'rejected', name: 'Rejected', domain: [['status','=','rejected']] },
        { id: 'failed', name: 'Failed', domain: [['status','=','failed']] },
        { id: 'all', name: 'All', domain: [], default: true },
      ],
      orderBy: ['createdAt DESC'], limit: 50,
    }
  },
  {
    id: 'webaigeneration.form', name: 'AI Generation', model: 'WebAIGeneration', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webaigeneration.form', name: 'AI Generation', type: 'form', model: 'WebAIGeneration', edit: false,
      fields: {
        kind: { type: 'enum', string: 'Kind' },
        prompt: { type: 'text', string: 'Prompt' },
        contextSummary: { type: 'jsonb', string: 'Context Summary' },
        providerId: { type: 'string', string: 'Provider' },
        modelName: { type: 'string', string: 'Model' },
        rawResponse: { type: 'jsonb', string: 'Raw Response' },
        output: { type: 'jsonb', string: 'Parsed Output' },
        promptTokens: { type: 'integer', string: 'Prompt Tokens' },
        completionTokens: { type: 'integer', string: 'Completion Tokens' },
        totalTokens: { type: 'integer', string: 'Total Tokens' },
        costUsd: { type: 'decimal', string: 'Cost (USD)' },
        latencyMs: { type: 'integer', string: 'Latency (ms)' },
        status: { type: 'enum', string: 'Status' },
        error: { type: 'text', string: 'Error' },
        pageId: { type: 'many2one', string: 'Page', relation: 'web_pages' },
        parentNodeId: { type: 'string', string: 'Parent Node ID' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['kind', 'status', 'modelName', 'totalTokens', 'costUsd', 'latencyMs'] }
        ],
        tabs: [
          { name: 'Prompt', groups: [
            { string: 'Prompt', columns: 1, fields: ['prompt'] },
            { string: 'Context Summary', columns: 1, fields: ['contextSummary'] },
          ]},
          { name: 'Output', groups: [
            { string: 'Parsed Output', columns: 1, fields: ['output'] },
            { string: 'Raw Response', columns: 1, fields: ['rawResponse'] },
            { string: 'Error', columns: 1, fields: ['error'] },
          ]},
          { name: 'Usage', groups: [
            { string: 'Tokens', columns: 3, fields: ['promptTokens', 'completionTokens', 'totalTokens'] },
            { string: 'Provider', columns: 2, fields: ['providerId', 'modelName'] },
          ]},
          { name: 'Target', groups: [
            { string: 'Where it was applied', columns: 2, fields: ['pageId', 'parentNodeId'] },
            { string: 'Ownership', columns: 3, fields: ['projectId', 'userId', 'companyId'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
