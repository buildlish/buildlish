export const webnodeViews = [
  {
    id: 'webnode.list', name: 'Nodes', model: 'WebNode', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webnode.list', name: 'Nodes', type: 'list', model: 'WebNode',
      fields: {
        name: { type: 'string', string: 'Name' },
        nodeType: { type: 'enum', string: 'Type', widget: 'badge' },
        tag: { type: 'string', string: 'Tag' },
        pageId: { type: 'many2one', string: 'Page', relation: 'web_pages' },
        symbolId: { type: 'many2one', string: 'Symbol', relation: 'web_symbols' },
        parentId: { type: 'many2one', string: 'Parent', relation: 'web_nodes' },
        sortOrder: { type: 'integer', string: 'Order' },
        hidden: { type: 'boolean', string: 'Hidden' },
        locked: { type: 'boolean', string: 'Locked' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'elements', name: 'Elements', domain: [['nodeType','=','element']] },
        { id: 'components', name: 'Components', domain: [['nodeType','=','component']] },
        { id: 'orphans', name: 'Orphans (no page)', domain: [['pageId','=',null]] },
        { id: 'all', name: 'All', domain: [], default: true },
      ],
      orderBy: ['pageId', 'parentId', 'sortOrder'], limit: 50,
    }
  },
  {
    id: 'webnode.form', name: 'Node', model: 'WebNode', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webnode.form', name: 'Node', type: 'form', model: 'WebNode', edit: true,
      fields: {
        name: { type: 'string', string: 'Name' },
        nodeType: { type: 'enum', string: 'Node Type', required: true },
        tag: { type: 'string', string: 'HTML Tag' },
        textContent: { type: 'text', string: 'Text Content' },
        blockCode: { type: 'string', string: 'Legacy Block Code' },
        parentId: { type: 'many2one', string: 'Parent', relation: 'web_nodes' },
        pageId: { type: 'many2one', string: 'Page', relation: 'web_pages' },
        symbolId: { type: 'many2one', string: 'Symbol Owner', relation: 'web_symbols' },
        instanceOfSymbolId: { type: 'many2one', string: 'Instance Of', relation: 'web_symbols' },
        dataSourceId: { type: 'string', string: 'Data Source ID' },
        sortOrder: { type: 'integer', string: 'Sort Order' },
        hidden: { type: 'boolean', string: 'Hidden' },
        locked: { type: 'boolean', string: 'Locked' },
        classes: { type: 'jsonb', string: 'Classes' },
        styles: { type: 'jsonb', string: 'Styles' },
        props: { type: 'jsonb', string: 'Props / Attributes' },
        bindings: { type: 'jsonb', string: 'Data Bindings' },
        slots: { type: 'jsonb', string: 'Slot Fills' },
        conditions: { type: 'jsonb', string: 'Conditions' },
        interactions: { type: 'jsonb', string: 'Interactions' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'nodeType', 'tag', 'sortOrder', 'hidden', 'locked'] }
        ],
        tabs: [
          { name: 'Tree', groups: [
            { string: 'Position', columns: 2, fields: ['parentId', 'pageId', 'symbolId'] },
            { string: 'Component', columns: 2, fields: ['instanceOfSymbolId', 'blockCode'] },
            { string: 'Content', columns: 1, fields: ['textContent'] },
          ]},
          { name: 'Style', groups: [
            { string: 'Classes', columns: 1, fields: ['classes'] },
            { string: 'Inline Styles', columns: 1, fields: ['styles'] },
          ]},
          { name: 'Props', groups: [
            { string: 'Element Props', columns: 1, fields: ['props'] },
            { string: 'Slot Fills', columns: 1, fields: ['slots'] },
          ]},
          { name: 'Data', groups: [
            { string: 'Bindings', columns: 1, fields: ['bindings'] },
            { string: 'Collection', columns: 1, fields: ['dataSourceId'] },
          ]},
          { name: 'Logic', groups: [
            { string: 'Conditional Render', columns: 1, fields: ['conditions'] },
            { string: 'Interactions', columns: 1, fields: ['interactions'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
