import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'views',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  underscored: false
})
export class View extends BaseModel {
  static schema = {
    id: { type: 'string', primary: true, length: 100 },

    name: { type: 'string', required: true, length: 100 },
    model: { type: 'string', required: true, length: 100 },
    type: { type: 'string', required: true, length: 50 },
    module: { type: 'string', default: 'base', length: 50 },

    definition: { type: 'jsonb', required: true },

    // View inheritance
    inherit_id: { type: 'string', length: 100 },
    mode: { type: 'string', length: 20, default: 'primary' },
    operations: { type: 'jsonb' },

    is_default: { type: 'boolean', default: false },
    is_active: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },

    access_rights: { type: 'jsonb' },
    context: { type: 'jsonb' },
    domain: { type: 'jsonb' }
  }

  static async getViewById(id: string) {
    return await View.findById(id)
  }

  static async getViewsForModel(model: string) {
    return await View.findAll({
      where: {
        model,
        is_active: true
      },
      orderBy: { sequence: 'asc' }
    })
  }

  static async getDefaultView(model: string, type: string = 'list') {
    return await View.findOne({
      model,
      type,
      is_default: true,
      is_active: true
    })
  }

  static async createOrUpdate(viewData: any) {
    const existing = await View.findById(viewData.id)
    if (existing) {
      return await View.update(viewData.id, viewData)
    } else {
      return await View.create(viewData)
    }
  }

  static async getExtensions(parentId: string) {
    return await View.findAll({
      where: { inherit_id: parentId, mode: 'extension', is_active: true },
      orderBy: { sequence: 'asc' },
    })
  }
}