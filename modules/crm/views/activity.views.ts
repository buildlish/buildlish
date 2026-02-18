export const activityViews = [
  {
    id: 'crmactivity.list', name: 'Activities', model: 'CrmActivity', type: 'list', module: 'crm', is_default: true,
    definition: {
      id: 'crmactivity.list', name: 'Activities', type: 'list', model: 'CrmActivity',
      fields: {
        name: { type: 'string', string: 'Title' },
        activityType: { type: 'selection', string: 'Type', widget: 'badge', selection: [['call','Call'],['meeting','Meeting'],['email','Email'],['task','Task'],['note','Note'],['follow_up','Follow Up']] },
        leadId: { type: 'many2one', string: 'Lead', relation: 'crm_leads' },
        userId: { type: 'many2one', string: 'Assigned To', relation: 'users' },
        dueDate: { type: 'datetime', string: 'Due Date' },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['planned','Planned'],['in_progress','In Progress'],['done','Done'],['cancelled','Cancelled'],['overdue','Overdue']] },
        priority: { type: 'selection', string: 'Priority', selection: [['low','Low'],['medium','Medium'],['high','High']] },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'planned', name: 'Planned', domain: [['status','=','planned']], default: true },
        { id: 'in_progress', name: 'In Progress', domain: [['status','=','in_progress']] },
        { id: 'done', name: 'Done', domain: [['status','=','done']] },
        { id: 'overdue', name: 'Overdue', domain: [['status','=','overdue']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['dueDate'], limit: 20,
    }
  },
  {
    id: 'crmactivity.form', name: 'Activity', model: 'CrmActivity', type: 'form', module: 'crm', is_default: true,
    definition: {
      id: 'crmactivity.form', name: 'Activity', type: 'form', model: 'CrmActivity', edit: true,
      fields: {
        name: { type: 'string', string: 'Title', required: true },
        activityType: { type: 'selection', string: 'Activity Type', required: true, selection: [['call','Call'],['meeting','Meeting'],['email','Email'],['task','Task'],['note','Note'],['follow_up','Follow Up']] },
        leadId: { type: 'many2one', string: 'Lead', relation: 'crm_leads' },
        userId: { type: 'many2one', string: 'Assigned To', relation: 'users' },
        dueDate: { type: 'datetime', string: 'Due Date' },
        duration: { type: 'decimal', string: 'Duration (hours)' },
        status: { type: 'selection', string: 'Status', required: true, selection: [['planned','Planned'],['in_progress','In Progress'],['done','Done'],['cancelled','Cancelled'],['overdue','Overdue']] },
        priority: { type: 'selection', string: 'Priority', selection: [['low','Low'],['medium','Medium'],['high','High']] },
        summary: { type: 'text', string: 'Summary' },
        description: { type: 'text', string: 'Description' },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'activityType', 'leadId', 'userId', 'dueDate', 'status'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { string: 'Activity Details', columns: 2, fields: ['duration', 'priority'] },
            { string: 'Summary', columns: 1, fields: ['summary'] },
            { string: 'Description', columns: 1, fields: ['description'] },
          ]},
        ],
        footer: [
          { fields: ['chatter'] }
        ],
      },
    }
  },
]
