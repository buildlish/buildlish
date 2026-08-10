import { BaseModel, Model } from '@buildlish/core'

/**
 * KnowledgeTag — first-class tag. Every tag is also a
 * `knowledge_nodes` row (`type='tag'`) so the graph can show tag
 * clusters as colored hubs and the AI can ask "what's tagged
 * #q4-renewal?".
 *
 * Tags are CHEAP — users create them by typing `#whatever` in a
 * body and the parser materializes the row on save. We don't gate
 * tag creation behind a UI.
 *
 * `parentTagId` lets `#sales/west` nest under `#sales` so the
 * graph viz can collapse leaves under their parent for a cleaner
 * birds-eye view at higher zoom levels.
 */
@Model({
  tableName: 'knowledge_tags',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class KnowledgeTag extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Slug WITHOUT the leading '#'. Lower-case. Slash-nested. */
    slug: { type: 'string', length: 120, unique: true, required: true },
    label: { type: 'string', length: 120 },
    description: { type: 'text' },

    color: { type: 'string', length: 16 },

    parentTagId: {
      type: 'uuid',
      reference: { table: 'knowledge_tags', onDelete: 'SET NULL' },
    },

    /** Materialised count for sorting "popular tags". Updated by
     *  the parser when entries are saved. */
    usageCount: { type: 'integer', default: 0 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['parentTagId'] },
  ]
}
