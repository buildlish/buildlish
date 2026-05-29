import { BaseModel, Model } from '@buildlish/core'

/**
 * WebSymbol — a reusable component definition (Webflow Symbol / Framer Component).
 *
 * A symbol owns its own WebNode tree (rooted at `rootNodeId`) and exposes a typed
 * prop surface (`propsSchema`). Instances are created by placing a WebNode of type
 * 'component' whose `instanceOfSymbolId` points here. Slot fills are stored on the
 * instance node's `slots` jsonb.
 */
@Model({
  tableName: 'web_symbols',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebSymbol extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, unique: true, length: 100 },
    description: { type: 'text' },

    symbolType: {
      type: 'enum',
      enumName: 'web_symbol_type_enum',
      enum: ['section', 'component', 'layout', 'commerce', 'form', 'navigation'],
      default: 'component'
    },

    category: { type: 'string', length: 80 },
    thumbnail: { type: 'string' },

    // Typed prop schema — array of { name, type, default, description, slot? }
    propsSchema: { type: 'jsonb' },

    // Root WebNode for this symbol's tree. Stored as a loose uuid to avoid a
    // circular FK chain with WebNode.symbolId; integrity is enforced in app code.
    rootNodeId: { type: 'uuid' },

    // System symbols ship with Buildlish and cannot be deleted from the UI
    isSystem: { type: 'boolean', default: false },

    // Null projectId = available across all projects
    projectId: {
      type: 'uuid',
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    status: {
      type: 'enum',
      enumName: 'web_symbol_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['symbolType'] },
    { columns: ['category'] },
    { columns: ['projectId'] },
    { columns: ['companyId'] },
    { columns: ['status'] }
  ]
}
