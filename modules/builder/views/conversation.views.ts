export const conversationViews = [
  {
    id: 'builderconversation.list', name: 'Conversations', model: 'BuilderConversation', type: 'list', module: 'builder', is_default: true,
    definition: {
      id: 'builderconversation.list', name: 'Conversations', type: 'list', model: 'BuilderConversation',
      fields: {
        title: { type: 'string', string: 'Title' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        providerId: { type: 'many2one', string: 'Provider', relation: 'builder_providers' },
        projectId: { type: 'many2one', string: 'Project', relation: 'builder_projects' },
        messageCount: { type: 'integer', string: 'Messages' },
        totalTokens: { type: 'integer', string: 'Tokens' },
        createdAt: { type: 'datetime', string: 'Started' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status', '=', 'active']], default: true },
        { id: 'completed', name: 'Completed', domain: [['status', '=', 'completed']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['-createdAt'], limit: 20,
    }
  },
  {
    id: 'builderconversation.form', name: 'Conversation', model: 'BuilderConversation', type: 'form', module: 'builder', is_default: true,
    definition: {
      id: 'builderconversation.form', name: 'Conversation', type: 'form', model: 'BuilderConversation', edit: true,
      header: {
        smartButtons: [
          { label: 'Messages', icon: 'message-square', model: 'BuilderMessage', domain: [['conversationId', '=', '{id}']] },
        ],
      },
      fields: {
        title: { type: 'string', string: 'Title', required: true },
        description: { type: 'text', string: 'Description' },
        status: { type: 'enum', string: 'Status' },
        providerId: { type: 'many2one', string: 'AI Provider', relation: 'builder_providers' },
        projectId: { type: 'many2one', string: 'Project', relation: 'builder_projects', link: true },
        messageCount: { type: 'integer', string: 'Messages', readonly: true },
        totalTokens: { type: 'integer', string: 'Total Tokens', readonly: true },
        agentContext: { type: 'json', string: 'Agent Context', readonly: true },
      },
      layout: {
        header: [
          { columns: 2, fields: ['title', 'status', 'providerId', 'projectId'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { columns: 2, fields: ['description', 'messageCount', 'totalTokens'] },
          ]},
          { name: 'Context', groups: [
            { string: 'Agent Context', columns: 1, fields: ['agentContext'] },
          ]},
        ],
      },
    }
  },
]
