export const contactTagViews = [
  {
    id: 'contact_tag.list',
    name: 'Contact Tags',
    model: 'ContactTag',
    type: 'list',
    module: 'contacts',
    is_default: true,
    definition: {
      id: 'contact_tag.list', name: 'Contact Tags', type: 'list', model: 'ContactTag',
      search: true, create: true, edit: true, delete: true, orderBy: ['name'],
      fields: {
        name:     { type: 'string',  string: 'Name' },
        color:    { type: 'color',   string: 'Colour' },
        isActive: { type: 'boolean', string: 'Active' },
      },
    },
  },
  {
    id: 'contact_tag.form',
    name: 'Contact Tag',
    model: 'ContactTag',
    type: 'form',
    module: 'contacts',
    is_default: true,
    definition: {
      id: 'contact_tag.form', name: 'Contact Tag', type: 'form', model: 'ContactTag', edit: true,
      fields: {
        name:     { type: 'string',  string: 'Name', required: true },
        color:    { type: 'color',   string: 'Colour' },
        isActive: { type: 'boolean', string: 'Active' },
      },
    },
  },
]
