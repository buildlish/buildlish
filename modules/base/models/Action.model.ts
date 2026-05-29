import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'actions',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false
})
export class Action extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', unique: true, length: 100 },
    description: { type: 'text' },

    type: {
      type: 'enum',
      enumName: 'action_type_enum',
      enum: ['window', 'url', 'server', 'client', 'report', 'wizard'],
      required: true
    },

    model: { type: 'string', length: 100 },
    viewId: { type: 'string', length: 100 },
    viewMode: { type: 'string', length: 100, default: 'list,form' },
    target: {
      type: 'enum',
      enumName: 'action_target_enum',
      enum: ['current', 'new', 'modal', 'fullscreen'],
      default: 'current'
    },

    url: { type: 'url' },
    method: { type: 'string', length: 100 },
    function: { type: 'string', length: 100 },

    // When set, the action is dispatched to a remote service (Python, Go, etc.)
    // registered under this code. The dispatcher forwards { ids, params } to
    // POST {service.baseUrl}/api/v1/{model}/action/{code} via RemoteService —
    // honoring tenant context, internal-secret auth, circuit breakers, tracing.
    // Leave empty to dispatch to a local in-process static method on the model.
    serviceCode: { type: 'string', length: 100 },

    // Server action fields
    confirm: { type: 'text' },
    multi: { type: 'boolean', default: false },
    states: { type: 'array', arrayType: 'string' },
    stateField: { type: 'string', length: 100 },

    context: { type: 'jsonb' },
    domain: { type: 'jsonb' },
    options: { type: 'jsonb' },
    params: { type: 'jsonb' },

    groups: { type: 'array', arrayType: 'string' },
    permissions: { type: 'array', arrayType: 'string' },

    binding: {
      type: 'enum',
      enumName: 'action_binding_enum',
      enum: ['action', 'action_multi', 'report', 'none'],
      default: 'none'
    },
    bindingModel: { type: 'string', length: 100 },
    bindingViewTypes: { type: 'array', arrayType: 'string' },

    isActive: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },

    icon: { type: 'string', length: 50 },
    help: { type: 'text' },

    metadata: { type: 'jsonb' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['model'] },
    { columns: ['type'] },
    { columns: ['bindingModel'] }
  ]
}