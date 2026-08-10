import { BaseModel, Model } from '@buildlish/core'

/**
 * KnowledgeCollection — a folder / topic / project space.
 *
 * Used to group entries (and their derived nodes) into navigable
 * sets. Collections nest: a "Q4 2026" collection can contain
 * "Renewals", "New logos", "Customer feedback" sub-collections.
 *
 * Each collection gets its own `knowledge_nodes` row so the AI can
 * include collection-level guidance ("when reading anything from
 * Q4-2026 collection, prefer SAR over USD") in its context walk.
 *
 * Collections are NOT skills — they're organisational. But they
 * carry an `aiGuidance` field that gets folded into the system
 * prompt for any conversation whose focal entry/strategy/playbook
 * lives inside them.
 */
@Model({
  tableName: 'knowledge_collections',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class KnowledgeCollection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', length: 150, required: true },
    slug: { type: 'string', length: 150, unique: true },
    description: { type: 'text' },

    /** Hex color shown in the graph viz and entry list. Keeps the
     *  overview visually scannable when there are dozens of
     *  collections. */
    color: { type: 'string', length: 16 },
    icon: { type: 'string', length: 40 },

    /** Nest. `null` = top-level collection. */
    parentId: {
      type: 'uuid',
      reference: { table: 'knowledge_collections', onDelete: 'CASCADE' },
    },

    /** Prompt addition the AI sees when working inside this
     *  collection — terse, one-paragraph max. */
    aiGuidance: { type: 'text' },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['parentId'] },
    { columns: ['slug'] },
  ]
}
