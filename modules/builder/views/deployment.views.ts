export const deploymentViews = [
  {
    id: 'builderdeployment.list', name: 'Deployments', model: 'BuilderDeployment', type: 'list', module: 'builder', is_default: true,
    definition: {
      id: 'builderdeployment.list', name: 'Deployments', type: 'list', model: 'BuilderDeployment',
      fields: {
        projectId: { type: 'many2one', string: 'Project', relation: 'builder_projects' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        deployMethod: { type: 'enum', string: 'Method' },
        artifactCount: { type: 'integer', string: 'Files' },
        startedAt: { type: 'datetime', string: 'Started' },
        completedAt: { type: 'datetime', string: 'Completed' },
        deployedBy: { type: 'many2one', string: 'Deployed By', relation: 'users' },
      },
      search: true, create: false, edit: false, delete: true,
      filters: [
        { id: 'success', name: 'Successful', domain: [['status', '=', 'success']], default: true },
        { id: 'failed', name: 'Failed', domain: [['status', '=', 'failed']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['-createdAt'], limit: 20,
    }
  },
  {
    id: 'builderdeployment.form', name: 'Deployment', model: 'BuilderDeployment', type: 'form', module: 'builder', is_default: true,
    definition: {
      id: 'builderdeployment.form', name: 'Deployment', type: 'form', model: 'BuilderDeployment', edit: false,
      fields: {
        projectId: { type: 'many2one', string: 'Project', relation: 'builder_projects' },
        status: { type: 'enum', string: 'Status' },
        deployMethod: { type: 'enum', string: 'Deploy Method' },
        artifactCount: { type: 'integer', string: 'Artifact Count' },
        filesWritten: { type: 'json', string: 'Files Written' },
        error: { type: 'text', string: 'Error' },
        errorDetails: { type: 'json', string: 'Error Details' },
        startedAt: { type: 'datetime', string: 'Started At' },
        completedAt: { type: 'datetime', string: 'Completed At' },
        deployedBy: { type: 'many2one', string: 'Deployed By', relation: 'users' },
        rollbackData: { type: 'json', string: 'Rollback Data' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['projectId', 'status', 'deployMethod', 'deployedBy'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { string: 'Timing', columns: 2, fields: ['startedAt', 'completedAt', 'artifactCount'] },
            { string: 'Files', columns: 1, fields: ['filesWritten'] },
          ]},
          { name: 'Errors', groups: [
            { columns: 1, fields: ['error', 'errorDetails'] },
          ]},
          { name: 'Rollback', groups: [
            { columns: 1, fields: ['rollbackData'] },
          ]},
        ],
      },
    }
  },
]
