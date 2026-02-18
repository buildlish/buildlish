export const webpageViews = [
  {
    id: 'webpage.list', name: 'Pages', model: 'WebPage', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webpage.list', name: 'Pages', type: 'list', model: 'WebPage',
      fields: {
        name: { type: 'string', string: 'Title' },
        slug: { type: 'string', string: 'Slug' },
        pageType: { type: 'selection', string: 'Type', selection: [['landing','Landing'],['about','About'],['contact','Contact'],['blog','Blog'],['product','Product'],['custom','Custom']] },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['draft','Draft'],['published','Published'],['archived','Archived']] },
        isHomepage: { type: 'boolean', string: 'Homepage' },
        sortOrder: { type: 'integer', string: 'Order' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'published', name: 'Published', domain: [['status','=','published']], default: false },
        { id: 'draft', name: 'Drafts', domain: [['status','=','draft']] },
        { id: 'all', name: 'All', domain: [], default: true },
      ],
      orderBy: ['sortOrder', 'name'], limit: 20,
    }
  },
  {
    id: 'webpage.form', name: 'Page', model: 'WebPage', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webpage.form', name: 'Page', type: 'form', model: 'WebPage', edit: true,
      fields: {
        name: { type: 'string', string: 'Title', required: true },
        slug: { type: 'string', string: 'URL Slug', required: true },
        pageType: { type: 'selection', string: 'Page Type', required: true, selection: [['landing','Landing'],['about','About'],['contact','Contact'],['blog','Blog'],['product','Product'],['custom','Custom']] },
        status: { type: 'selection', string: 'Status', required: true, selection: [['draft','Draft'],['published','Published'],['archived','Archived']] },
        isHomepage: { type: 'boolean', string: 'Set as Homepage' },
        sortOrder: { type: 'integer', string: 'Sort Order' },
        content: { type: 'jsonb', string: 'Page Content', widget: 'page_builder' },
        description: { type: 'text', string: 'Meta Description' },
        keywords: { type: 'string', string: 'Meta Keywords' },
        ogImage: { type: 'string', string: 'OG Image URL' },
        themeId: { type: 'many2one', string: 'Theme', relation: 'web_themes' },
        headerNavId: { type: 'many2one', string: 'Header Navigation', relation: 'web_navigations' },
        footerNavId: { type: 'many2one', string: 'Footer Navigation', relation: 'web_navigations' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        publishedAt: { type: 'datetime', string: 'Published At' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'slug', 'pageType', 'status', 'isHomepage', 'sortOrder'] }
        ],
        tabs: [
          { name: 'Content', groups: [
            { string: 'Page Blocks', columns: 1, fields: ['content'] },
          ]},
          { name: 'SEO', groups: [
            { string: 'Search Engine Optimization', columns: 2, fields: ['description', 'keywords', 'ogImage'] },
          ]},
          { name: 'Settings', groups: [
            { string: 'Display', columns: 2, fields: ['themeId', 'companyId'] },
            { string: 'Navigation', columns: 2, fields: ['headerNavId', 'footerNavId'] },
            { string: 'Publishing', columns: 2, fields: ['publishedAt'] },
          ]},
        ],
      },
    }
  },
]
