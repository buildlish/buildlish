import { BaseModel, Model } from '@buildlish/core'

/**
 * WebNode — the atomic unit of the page document tree.
 *
 * A page is rendered by walking a tree of WebNodes rooted at WebPage.rootNodeId.
 * Each node is one of:
 *   - element:  a primitive HTML element (div, h1, img, a, button, section, form, input, …)
 *   - component: an instance of a reusable WebSymbol
 *   - slot:     a placeholder filled when a symbol is instantiated
 *   - text:     a text leaf (uses `textContent`)
 *   - block:    legacy block-template reference rendered by BlockRenderer (migration path)
 *   - collection: repeats children once per record from a WebDataSource
 */
@Model({
  tableName: 'web_nodes',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebNode extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    nodeType: {
      type: 'enum',
      enumName: 'web_node_type_enum',
      enum: ['element', 'component', 'slot', 'text', 'block', 'collection', 'code'],
      default: 'element'
    },

    // For element nodes: the HTML tag (div, h1, img, a, button, section, …)
    tag: { type: 'string', length: 40 },

    // For text nodes: the raw text content
    textContent: { type: 'text' },

    // For block nodes (legacy migration path): the WebBlock.code to render
    blockCode: { type: 'string', length: 100 },

    // Optional human-friendly node name shown in the Studio tree
    name: { type: 'string', length: 120 },

    // Parent in the tree (null for root nodes)
    parentId: {
      type: 'uuid',
      reference: { table: 'web_nodes', field: 'id', onDelete: 'CASCADE' }
    },

    // Which page this node belongs to (null if it lives inside a symbol definition)
    pageId: {
      type: 'uuid',
      reference: { table: 'web_pages', field: 'id', onDelete: 'CASCADE' }
    },

    // Which symbol this node belongs to (null if it lives directly on a page)
    symbolId: {
      type: 'uuid',
      reference: { table: 'web_symbols', field: 'id', onDelete: 'CASCADE' }
    },

    // For component nodes: which symbol is being instantiated
    instanceOfSymbolId: {
      type: 'uuid',
      reference: { table: 'web_symbols', field: 'id', onDelete: 'SET NULL' }
    },

    // For code nodes: which WebCodeComponent module is being rendered
    codeComponentId: {
      type: 'uuid',
      reference: { table: 'web_code_components', field: 'id', onDelete: 'SET NULL' }
    },

    // For collection nodes: which data source drives the loop.
    // The WebDataSource model lands in Phase 3 (Bindings); stored as a loose uuid until then.
    dataSourceId: { type: 'uuid' },

    // Webflow-style reusable class names referenced by this node (array of WebClass.name)
    classes: { type: 'jsonb' },

    // Inline styles, structured as { [breakpoint]: { [state]: { [cssProp]: value } } }
    // e.g. { base: { default: { padding: '24px' } }, md: { hover: { background: '#000' } } }
    styles: { type: 'jsonb' },

    // Element attributes / component props (e.g. href, src, alt, placeholder, propName)
    props: { type: 'jsonb' },

    // Data bindings — map prop name → { source, record, field, transform }
    // e.g. { src: { source: 'model:products', record: '$loop.item', field: 'imageUrl' } }
    bindings: { type: 'jsonb' },

    // Per-component slot fills (when this node is a component instance)
    slots: { type: 'jsonb' },

    // Conditional rendering rules (array of { expr, mode: 'show'|'hide' })
    conditions: { type: 'jsonb' },

    // Interaction definitions — array of { trigger, conditions, actions[] }
    interactions: { type: 'jsonb' },

    // Order among siblings under parentId
    sortOrder: { type: 'integer', default: 0 },

    // Whether the node is locked in the editor (no drag/edit)
    locked: { type: 'boolean', default: false },

    // Whether the node is hidden in the rendered output
    hidden: { type: 'boolean', default: false },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    parent: { type: 'belongsTo', model: 'WebNode', foreignKey: 'parentId' },
    page: { type: 'belongsTo', model: 'WebPage', foreignKey: 'pageId' },
    symbol: { type: 'belongsTo', model: 'WebSymbol', foreignKey: 'symbolId' },
    instanceOf: { type: 'belongsTo', model: 'WebSymbol', foreignKey: 'instanceOfSymbolId' },
    codeComponent: { type: 'belongsTo', model: 'WebCodeComponent', foreignKey: 'codeComponentId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['pageId'] },
    { columns: ['symbolId'] },
    { columns: ['parentId'] },
    { columns: ['instanceOfSymbolId'] },
    { columns: ['nodeType'] },
    { columns: ['pageId', 'parentId', 'sortOrder'] }
  ]

  /** Fetch every node belonging to a page (caller assembles the tree in memory). */
  static async findByPage(pageId: string): Promise<any[]> {
    return this.findAll({
      where: { pageId },
      orderBy: ['parentId', 'sortOrder']
    })
  }

  /** Fetch every node belonging to a symbol definition. */
  static async findBySymbol(symbolId: string): Promise<any[]> {
    return this.findAll({
      where: { symbolId },
      orderBy: ['parentId', 'sortOrder']
    })
  }
}
