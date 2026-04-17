export const projectViews = [
  {
    id: 'builderproject.list', name: 'Projects', model: 'BuilderProject', type: 'list', module: 'builder', is_default: true,
    definition: {
      id: 'builderproject.list', name: 'Projects', type: 'list', model: 'BuilderProject',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        targetType: { type: 'enum', string: 'Target' },
        version: { type: 'string', string: 'Version' },
        lastGeneratedAt: { type: 'datetime', string: 'Last Generated' },
        lastDeployedAt: { type: 'datetime', string: 'Last Deployed' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status', '!=', 'archived']], default: true },
        { id: 'deployed', name: 'Deployed', domain: [['status', '=', 'deployed']] },
        { id: 'draft', name: 'Draft', domain: [['status', '=', 'draft']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['-createdAt'], limit: 20,
    }
  },
  {
    id: 'builderproject.form', name: 'Project', model: 'BuilderProject', type: 'form', module: 'builder', is_default: true,
    definition: {
      id: 'builderproject.form', name: 'Project', type: 'form', model: 'BuilderProject', edit: true,
      header: {
        smartButtons: [
          { label: 'Artifacts', icon: 'file-code', model: 'BuilderArtifact', domain: [['projectId', '=', '{id}']] },
          { label: 'Deployments', icon: 'rocket', model: 'BuilderDeployment', domain: [['projectId', '=', '{id}']] },
        ],
      },
      fields: {
        name: { type: 'string', string: 'Project Name', required: true },
        code: { type: 'string', string: 'Module Code', required: true },
        description: { type: 'text', string: 'Description' },
        status: { type: 'enum', string: 'Status' },
        targetType: { type: 'enum', string: 'Target Type' },
        extendModule: { type: 'string', string: 'Extend Module' },
        moduleConfig: { type: 'json', string: 'Module Config' },
        manifest: { type: 'json', string: 'Manifest' },
        summary: { type: 'json', string: 'Summary' },
        version: { type: 'string', string: 'Version' },
        outputPath: { type: 'string', string: 'Output Path', readonly: true },
        conversationId: { type: 'many2one', string: 'Conversation', relation: 'builder_conversations' },
        lastGeneratedAt: { type: 'datetime', string: 'Last Generated', readonly: true },
        lastDeployedAt: { type: 'datetime', string: 'Last Deployed', readonly: true },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'status', 'targetType', 'version'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Details', columns: 2, fields: ['description', 'extendModule', 'conversationId', 'outputPath'] },
            { string: 'Timestamps', columns: 2, fields: ['lastGeneratedAt', 'lastDeployedAt'] },
          ]},
          { name: 'Configuration', groups: [
            { string: 'Module Config', columns: 1, fields: ['moduleConfig'] },
          ]},
          { name: 'Output', groups: [
            { string: 'Generated Manifest', columns: 1, fields: ['manifest'] },
            { string: 'Summary', columns: 1, fields: ['summary'] },
          ]},
        ],
      },
    }
  },
]
