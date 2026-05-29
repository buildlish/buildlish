/**
 * Configuration views for the small CRM reference tables: lost reasons
 * and tags. (Sources and Campaigns moved to operations.utm — see
 * operations/modules/utm/views.)
 */

const meta = (id: string, model: string, module: string, fields: Record<string, any>, opts?: {
  smartButtons?: { label: string; icon?: string; model: string; domain: any[] }[]
}) => [
  {
    id: `${id}.list`, name: id, model, type: 'list', module, is_default: true,
    definition: {
      id: `${id}.list`, name: id, type: 'list', model,
      search: true, create: true, edit: true, delete: true,
      orderBy: fields.sequence ? ['sequence', 'name'] : fields.name ? ['name'] : ['id'],
      fields,
    },
  },
  {
    id: `${id}.form`, name: id, model, type: 'form', module, is_default: false,
    definition: {
      id: `${id}.form`, name: id, type: 'form', model, edit: true,
      ...(opts?.smartButtons ? { header: { smartButtons: opts.smartButtons } } : {}),
      fields,
      layout: { tabs: [{ name: 'crm.tab.details', groups: [{ columns: 2, fields: Object.keys(fields) }] }] },
    },
  },
]

export const crmLostReasonViews = meta('crmlostreason', 'CrmLostReason', 'crm', {
  name:        { type: 'string',  string: 'crm.field.name', required: true, widget: 'title' },
  code:        { type: 'string',  string: 'crm.field.code' },
  description: { type: 'text',    string: 'crm.field.description' },
  color:       { type: 'color',   string: 'crm.field.color' },
  sequence:    { type: 'integer', string: 'crm.field.sequence' },
  isActive:    { type: 'boolean', string: 'crm.field.active' },
}, {
  smartButtons: [
    { label: 'crm.smart.lost_leads', icon: 'x', model: 'crm_leads',
      domain: [['lostReasonId', '=', '{id}']] },
  ],
})

export const crmTagViews = meta('crmtag', 'CrmTag', 'crm', {
  name:     { type: 'string',  string: 'crm.field.name', required: true },
  color:    { type: 'color',   string: 'crm.field.color' },
  isActive: { type: 'boolean', string: 'crm.field.active' },
})
