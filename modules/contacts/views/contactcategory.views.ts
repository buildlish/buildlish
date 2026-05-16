export const contactCategoryViews = [
  {
    id: 'contact_category.list',
    name: 'Contact Categories',
    model: 'ContactCategory',
    type: 'list',
    module: 'contacts',
    is_default: true,
    definition: {
      id: 'contact_category.list', name: 'Contact Categories', type: 'list', model: 'ContactCategory',
      search: true, create: true, edit: true, delete: true, orderBy: ['sequence'],
      fields: {
        name:     { type: 'string',   string: 'Name' },
        code:     { type: 'string',   string: 'Code' },
        parentId: { type: 'many2one', string: 'Parent', reference: 'contact_categories' },
        color:    { type: 'color',    string: 'Colour' },
        sequence: { type: 'integer',  string: 'Seq' },
        isActive: { type: 'boolean',  string: 'Active' },
      },
    },
  },
  {
    id: 'contact_category.form',
    name: 'Contact Category',
    model: 'ContactCategory',
    type: 'form',
    module: 'contacts',
    is_default: true,
    definition: {
      id: 'contact_category.form', name: 'Contact Category', type: 'form', model: 'ContactCategory', edit: true,
      fields: {
        name:        { type: 'string',   string: 'Name', required: true },
        code:        { type: 'string',   string: 'Code' },
        description: { type: 'text',     string: 'Description' },
        parentId:    { type: 'many2one', string: 'Parent', reference: 'contact_categories' },
        color:       { type: 'color',    string: 'Colour' },
        icon:        { type: 'string',   string: 'Icon' },
        sequence:    { type: 'integer',  string: 'Sequence' },
        isActive:    { type: 'boolean',  string: 'Active' },
      },
      layout: {
        header: [{ columns: 2, fields: ['name', 'code', 'parentId', 'isActive'] }],
        tabs: [{
          name: 'Details',
          groups: [{ columns: 2, fields: ['description', 'color', 'icon', 'sequence'] }],
        }],
      },
    },
  },
]
