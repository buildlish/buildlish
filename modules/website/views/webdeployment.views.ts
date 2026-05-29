export const webdeploymentViews = [
  {
    id: 'webdeployment.list', name: 'Deployments', model: 'WebDeployment', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webdeployment.list', name: 'Deployments', type: 'list', model: 'WebDeployment',
      fields: {
        name: { type: 'string', string: 'Name' },
        version: { type: 'string', string: 'Version' },
        target: { type: 'enum', string: 'Target', widget: 'badge' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        publicUrl: { type: 'string', string: 'URL' },
        startedAt: { type: 'datetime', string: 'Started' },
        finishedAt: { type: 'datetime', string: 'Finished' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'live', name: 'Live', domain: [['status','=','live']], default: true },
        { id: 'failed', name: 'Failed', domain: [['status','=','failed']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['createdAt DESC'], limit: 50,
    }
  },
  {
    id: 'webdeployment.form', name: 'Deployment', model: 'WebDeployment', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webdeployment.form', name: 'Deployment', type: 'form', model: 'WebDeployment', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        version: { type: 'string', string: 'Version' },
        target: { type: 'enum', string: 'Target' },
        status: { type: 'enum', string: 'Status' },
        snapshot: { type: 'jsonb', string: 'Snapshot' },
        buildUrl: { type: 'string', string: 'Build URL' },
        publicUrl: { type: 'string', string: 'Public URL' },
        artifactUrl: { type: 'string', string: 'Artifact URL' },
        buildLog: { type: 'text', string: 'Build Log' },
        error: { type: 'text', string: 'Error' },
        startedAt: { type: 'datetime', string: 'Started At' },
        finishedAt: { type: 'datetime', string: 'Finished At' },
        projectId: { type: 'many2one', string: 'Project', required: true, relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'version', 'target', 'status', 'projectId'] }
        ],
        tabs: [
          { name: 'URLs', groups: [
            { string: 'Endpoints', columns: 1, fields: ['publicUrl', 'buildUrl', 'artifactUrl'] },
          ]},
          { name: 'Build', groups: [
            { string: 'Timing', columns: 2, fields: ['startedAt', 'finishedAt'] },
            { string: 'Log', columns: 1, fields: ['buildLog'] },
            { string: 'Error', columns: 1, fields: ['error'] },
          ]},
          { name: 'Snapshot', groups: [
            { string: 'Captured State', columns: 1, fields: ['snapshot'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
