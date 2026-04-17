export const pageViews = [
  {
    id: 'monitor_page.list',
    name: 'Pages',
    model: 'MonitorPage',
    type: 'list',
    module: 'monitor',
    is_default: true,
    definition: {
      id: 'monitor_page.list',
      name: 'Pages',
      type: 'list',
      model: 'MonitorPage',
      search: true,
      create: true,
      edit: true,
      delete: true,
      orderBy: ['url'],
      fields: {
        url: { type: 'url', string: 'URL' },
        title: { type: 'string', string: 'Title' },
        seoScore: { type: 'integer', string: 'SEO Score' },
        issueCount: { type: 'integer', string: 'Issues' },
        loadTime: { type: 'decimal', string: 'Load Time' },
        statusCode: { type: 'integer', string: 'Status Code' },
        lastAuditedAt: { type: 'datetime', string: 'Last Audited At' },
      },
      filters: [
        { id: 'all', name: 'All', domain: [], default: true },
      ],
    },
  },
]
