import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'menus',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  underscored: false
})
export class Menu extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', unique: true, length: 50 },
    description: { type: 'text' },

    app_id: { type: 'uuid', reference: { table: 'modules', field: 'id' } },
    parent_id: { type: 'uuid', reference: { table: 'menus', field: 'id' } },
    sequence: { type: 'integer', default: 10 },
    level: { type: 'integer', default: 0 },
    path: { type: 'text' },

    type: {
      type: 'enum',
      enumName: 'menu_type_enum',
      enum: ['menu', 'action', 'separator', 'group'],
      default: 'menu'
    },

    action_type: {
      type: 'enum',
      enumName: 'menu_actionType_enum',
      enum: ['view', 'url', 'function', 'report', 'wizard']
    },

    icon: { type: 'string', length: 50 },
    badge: { type: 'string', length: 20 },
    badge_color: { type: 'string', length: 20 },

    view_id: { type: 'string', length: 100 },
    model: { type: 'string', length: 100 },
    view_type: { type: 'string', length: 20 },

    url: { type: 'url' },
    target: {
      type: 'enum',
      enumName: 'menu_target_enum',
      enum: ['_self', '_blank', '_parent', '_top'],
      selection: [['_self', 'Same Tab'], ['_blank', 'New Tab'], ['_parent', 'Parent Frame'], ['_top', 'Top Frame']],
      default: '_self'
    },

    function: { type: 'string', length: 100 },
    params: { type: 'jsonb' },
    context: { type: 'jsonb' },
    domain: { type: 'jsonb' },

    groups: { type: 'array', arrayType: 'string' },
    permissions: { type: 'array', arrayType: 'string' },
    personas: {
      type: 'jsonb',
      help: 'Optional array of persona codes that may see this menu. Empty or null = visible to every persona. Evaluated against the active persona on the request (req.user.personaCode).'
    },

    is_active: { type: 'boolean', default: true },
    is_visible: { type: 'boolean', default: true },
    is_mobile: { type: 'boolean', default: true },

    metadata: { type: 'jsonb' }
  }

  static indexes = [
    { columns: ['app_id'] },
    { columns: ['parent_id'] },
    { columns: ['sequence'] },
    { columns: ['code'] },
    { columns: ['is_active'] },
    { columns: ['model'] }
  ]

  static relations = {
    parent: { type: 'belongsTo', model: 'Menu', foreignKey: 'parent_id' },
    children: { type: 'hasMany', model: 'Menu', foreignKey: 'parent_id' }
  }
}