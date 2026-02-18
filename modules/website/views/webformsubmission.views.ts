export const webformsubmissionViews = [
  {
    id: 'webformsubmission.list', name: 'Form Submissions', model: 'WebFormSubmission', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webformsubmission.list', name: 'Form Submissions', type: 'list', model: 'WebFormSubmission',
      fields: {
        formId: { type: 'many2one', string: 'Form', relation: 'web_forms' },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['new','New'],['read','Read'],['processed','Processed'],['archived','Archived']] },
        ipAddress: { type: 'string', string: 'IP Address' },
        createdAt: { type: 'datetime', string: 'Submitted At' },
      },
      search: true, create: false, edit: true, delete: true,
      filters: [
        { id: 'new', name: 'New', domain: [['status','=','new']], default: true },
        { id: 'read', name: 'Read', domain: [['status','=','read']] },
        { id: 'processed', name: 'Processed', domain: [['status','=','processed']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['-createdAt'], limit: 20,
    }
  },
  {
    id: 'webformsubmission.form', name: 'Submission', model: 'WebFormSubmission', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webformsubmission.form', name: 'Submission', type: 'form', model: 'WebFormSubmission', edit: true,
      fields: {
        formId: { type: 'many2one', string: 'Form', relation: 'web_forms' },
        status: { type: 'selection', string: 'Status', required: true, selection: [['new','New'],['read','Read'],['processed','Processed'],['archived','Archived']] },
        data: { type: 'jsonb', string: 'Submitted Data' },
        ipAddress: { type: 'string', string: 'IP Address' },
        userAgent: { type: 'text', string: 'User Agent' },
        referrer: { type: 'string', string: 'Referrer' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['formId', 'status'] }
        ],
        tabs: [
          { name: 'Data', groups: [
            { string: 'Submitted Data', columns: 1, fields: ['data'] },
          ]},
          { name: 'Details', groups: [
            { string: 'Request Info', columns: 2, fields: ['ipAddress', 'referrer'] },
            { columns: 1, fields: ['userAgent'] },
            { columns: 2, fields: ['companyId'] },
          ]},
        ],
      },
    }
  },
]
