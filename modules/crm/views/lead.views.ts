export const leadViews = [
  {
    id: 'crmlead.list', name: 'Leads', model: 'CrmLead', type: 'list', module: 'crm', is_default: true,
    definition: {
      id: 'crmlead.list', name: 'Leads', type: 'list', model: 'CrmLead',
      fields: {
        name: { type: 'string', string: 'Name' },
        contactName: { type: 'string', string: 'Contact' },
        companyName: { type: 'string', string: 'Company' },
        email: { type: 'email', string: 'Email' },
        phone: { type: 'phone', string: 'Phone' },
        stageId: { type: 'many2one', string: 'Stage', relation: 'crm_stages' },
        userId: { type: 'many2one', string: 'Salesperson', relation: 'users' },
        priority: { type: 'selection', string: 'Priority', widget: 'badge', selection: [['low','Low'],['medium','Medium'],['high','High'],['urgent','Urgent']] },
        expectedRevenue: { type: 'decimal', string: 'Expected Revenue' },
        expectedCloseDate: { type: 'date', string: 'Expected Close' },
        source: { type: 'selection', string: 'Source', selection: [['website','Website'],['email','Email'],['phone','Phone'],['referral','Referral'],['social_media','Social Media'],['advertisement','Advertisement'],['trade_show','Trade Show'],['cold_call','Cold Call'],['other','Other']] },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'my', name: 'My Leads', domain: [], default: true },
        { id: 'leads', name: 'Leads', domain: [['type','=','lead']] },
        { id: 'opportunities', name: 'Opportunities', domain: [['type','=','opportunity']] },
        { id: 'won', name: 'Won', domain: [['active','=','false']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['createdAt'], limit: 20,
    }
  },
  {
    id: 'crmlead.form', name: 'Lead', model: 'CrmLead', type: 'form', module: 'crm', is_default: true,
    definition: {
      id: 'crmlead.form', name: 'Lead', type: 'form', model: 'CrmLead', edit: true,
      fields: {
        name: { type: 'string', string: 'Lead Title', required: true },
        type: { type: 'selection', string: 'Type', required: true, selection: [['lead','Lead'],['opportunity','Opportunity']] },
        contactName: { type: 'string', string: 'Contact Name' },
        email: { type: 'email', string: 'Email' },
        phone: { type: 'phone', string: 'Phone' },
        mobile: { type: 'phone', string: 'Mobile' },
        jobTitle: { type: 'string', string: 'Job Title' },
        website: { type: 'url', string: 'Website' },
        companyName: { type: 'string', string: 'Company Name' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        stageId: { type: 'many2one', string: 'Stage', relation: 'crm_stages' },
        userId: { type: 'many2one', string: 'Salesperson', relation: 'users' },
        priority: { type: 'selection', string: 'Priority', selection: [['low','Low'],['medium','Medium'],['high','High'],['urgent','Urgent']] },
        probability: { type: 'decimal', string: 'Probability (%)' },
        expectedRevenue: { type: 'decimal', string: 'Expected Revenue' },
        expectedCloseDate: { type: 'date', string: 'Expected Close Date' },
        source: { type: 'selection', string: 'Source', selection: [['website','Website'],['email','Email'],['phone','Phone'],['referral','Referral'],['social_media','Social Media'],['advertisement','Advertisement'],['trade_show','Trade Show'],['cold_call','Cold Call'],['other','Other']] },
        medium: { type: 'string', string: 'Medium' },
        campaign: { type: 'string', string: 'Campaign' },
        street: { type: 'string', string: 'Street' },
        city: { type: 'string', string: 'City' },
        state: { type: 'string', string: 'State' },
        zip: { type: 'string', string: 'Zip' },
        country: { type: 'string', string: 'Country' },
        description: { type: 'text', string: 'Description' },
        internalNotes: { type: 'text', string: 'Internal Notes' },
        lostReason: { type: 'text', string: 'Lost Reason' },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'type', 'stageId', 'userId', 'priority', 'probability'] }
        ],
        tabs: [
          { name: 'Contact', groups: [
            { string: 'Contact Information', columns: 2, fields: ['contactName', 'email', 'phone', 'mobile', 'jobTitle', 'website'] },
            { string: 'Company', columns: 2, fields: ['companyName', 'companyId'] },
          ]},
          { name: 'Opportunity', groups: [
            { string: 'Revenue', columns: 2, fields: ['expectedRevenue', 'expectedCloseDate'] },
            { string: 'Marketing', columns: 2, fields: ['source', 'medium', 'campaign'] },
          ]},
          { name: 'Address', groups: [
            { columns: 2, fields: ['street', 'city', 'state', 'zip', 'country'] },
          ]},
          { name: 'Notes', groups: [
            { string: 'Description', columns: 1, fields: ['description'] },
            { string: 'Internal Notes', columns: 1, fields: ['internalNotes'] },
            { string: 'Lost Reason', columns: 1, fields: ['lostReason'] },
          ]},
        ],
        footer: [
          { fields: ['chatter'] }
        ],
      },
    }
  },
  {
    id: 'crmlead.kanban', name: 'Pipeline', model: 'CrmLead', type: 'kanban', module: 'crm', is_default: false,
    definition: {
      id: 'crmlead.kanban', name: 'Pipeline', type: 'kanban', model: 'CrmLead',
      fields: {
        name: { type: 'string', string: 'Name' },
        contactName: { type: 'string', string: 'Contact' },
        companyName: { type: 'string', string: 'Company' },
        email: { type: 'email', string: 'Email' },
        phone: { type: 'phone', string: 'Phone' },
        stageId: { type: 'many2one', string: 'Stage', relation: 'crm_stages' },
        userId: { type: 'many2one', string: 'Salesperson', relation: 'users' },
        priority: { type: 'selection', string: 'Priority', widget: 'badge', selection: [['low','Low'],['medium','Medium'],['high','High'],['urgent','Urgent']] },
        expectedRevenue: { type: 'decimal', string: 'Expected Revenue' },
        expectedCloseDate: { type: 'date', string: 'Expected Close' },
      },
      groupBy: 'stageId',
      titleField: 'name',
      cardFields: ['contactName', 'companyName', 'expectedRevenue', 'expectedCloseDate', 'priority'],
      aggregateField: 'expectedRevenue',
      search: true, create: true, edit: true, delete: true,
    }
  },
]
