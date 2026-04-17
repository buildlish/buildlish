export const planViews = [
  {
    id: 'builderplan.list',
    name: 'Plans',
    model: 'BuilderPlan',
    type: 'list',
    module: 'builder',
    is_default: true,
    definition: {
      fields: {
        name: { type: 'string', string: 'Name' },
        status: { type: 'enum', string: 'Status', widget: 'badge', enum: ['draft', 'planning', 'ready', 'in_progress', 'completed', 'archived'] },
        totalTasks: { type: 'integer', string: 'Tasks' },
        completedTasks: { type: 'integer', string: 'Done' },
        createdAt: { type: 'timestamptz', string: 'Created' },
      },
      filters: [
        { id: 'active', name: 'Active', domain: [['status', 'not in', ['archived']]], default: true },
        { id: 'ready', name: 'Ready to Build', domain: [['status', '=', 'ready']] },
        { id: 'in_progress', name: 'In Progress', domain: [['status', '=', 'in_progress']] },
      ],
      orderBy: ['-createdAt'],
    },
  },
  {
    id: 'builderplan.form',
    name: 'Plan',
    model: 'BuilderPlan',
    type: 'form',
    module: 'builder',
    is_default: true,
    definition: {
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        status: { type: 'enum', string: 'Status', widget: 'badge', enum: ['draft', 'planning', 'ready', 'in_progress', 'completed', 'archived'] },
        description: { type: 'text', string: 'Description' },
        requirement: { type: 'text', string: 'Requirement' },
        totalTasks: { type: 'integer', string: 'Total Tasks', readonly: true },
        completedTasks: { type: 'integer', string: 'Completed Tasks', readonly: true },
        projectId: { type: 'many2one', string: 'Project', relation: 'builder_projects' },
        conversationId: { type: 'many2one', string: 'Conversation', relation: 'builder_conversations' },
        erdDiagram: { type: 'text', string: 'ERD Diagram' },
        workflowDiagram: { type: 'text', string: 'Workflow Diagram' },
        userJourneyDiagram: { type: 'text', string: 'User Journey Diagram' },
        phases: { type: 'json', string: 'Phases' },
        recommendation: { type: 'json', string: 'Recommendation', readonly: true },
      },
      header: {
        statusBar: { field: 'status' },
      },
      layout: {
        header: [{ columns: 2, fields: ['name', 'status'] }],
        tabs: [
          {
            name: 'Overview',
            groups: [
              { string: 'Details', columns: 2, fields: ['description', 'requirement', 'totalTasks', 'completedTasks'] },
              { string: 'Links', columns: 2, fields: ['projectId', 'conversationId'] },
            ],
          },
          {
            name: 'Diagrams',
            groups: [
              { string: 'Entity Relationships', columns: 1, fields: ['erdDiagram'] },
              { string: 'Workflow', columns: 1, fields: ['workflowDiagram'] },
              { string: 'User Journey', columns: 1, fields: ['userJourneyDiagram'] },
            ],
          },
          {
            name: 'Plan Data',
            groups: [
              { string: 'Phases', columns: 1, fields: ['phases'] },
              { string: 'Recommendation', columns: 1, fields: ['recommendation'] },
            ],
          },
        ],
      },
    },
  },
]
