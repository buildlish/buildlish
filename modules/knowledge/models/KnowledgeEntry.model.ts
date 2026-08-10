import { BaseModel, Model } from '@buildlish/core'

/**
 * KnowledgeEntry — a markdown wiki entry. The bread-and-butter of
 * the knowledge module: SOPs, customer briefs, post-mortems,
 * decision logs, anything the team writes down.
 *
 * Wiki-style `[[link]]` markers in the body are parsed into
 * `knowledge_links` rows by `WikiLinkParser` after every save —
 * exactly like Obsidian. Bracket targets can reference any node by
 * (type, key) or by entry title. Unresolved targets become
 * "orphan" edges that surface in the graph as dashed lines, so
 * users see what they meant to link before the target exists.
 *
 * Each entry has a corresponding `knowledge_nodes` row of
 * `type='entry'` so the graph can include it without joining. The
 * service layer keeps the two in lockstep — there's never an
 * Entry without a Node, and the Node's `refId` always resolves.
 */
@Model({
  tableName: 'knowledge_entries',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class KnowledgeEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    title: { type: 'string', length: 200, required: true },
    /** URL-safe identifier for `[[slug]]` linking. Auto-generated
     *  from title; collisions get a suffix. */
    slug: { type: 'string', length: 200, unique: true },

    body: { type: 'text', required: true },
    bodyFormat: {
      type: 'enum',
      enumName: 'knowledge_entry_format',
      enum: ['markdown', 'mdx', 'plain'],
      default: 'markdown',
    },

    /** Optional structured front-matter parsed from the body's YAML
     *  block. Keys like `status: draft`, `owner: ahmed`, `expiresAt:
     *  2026-12-31` end up here for filters + dashboards. */
    frontmatter: { type: 'jsonb' },

    /** Soft taxonomy — drives quick-filters in the entry list.
     *  Distinct from graph tags (those are nodes themselves). */
    category: {
      type: 'enum',
      enumName: 'knowledge_entry_category',
      enum: [
        'note',
        'sop',
        'policy',
        'meeting',
        'decision',
        'post_mortem',
        'customer_brief',
        'product_brief',
        'research',
        'other',
      ],
      default: 'note',
    },

    /** Lifecycle. Drafts don't show in the AI's auto-context. */
    status: {
      type: 'enum',
      enumName: 'knowledge_entry_status',
      enum: ['draft', 'published', 'archived'],
      default: 'draft',
    },

    /** Owning collection — many entries to one collection. Nullable
     *  for entries that don't fit any. */
    collectionId: {
      type: 'uuid',
      reference: { table: 'knowledge_collections', onDelete: 'SET NULL' },
    },

    /** Cached count of outbound wiki_links — handy for sorting
     *  "most connected entries". Recomputed on save by the parser. */
    linkCount: { type: 'integer', default: 0 },
    /** Backlink count — same, but for incoming wiki_links. */
    backlinkCount: { type: 'integer', default: 0 },

    /** Pinned to the graph view's overview tab — limited to ~20
     *  total per tenant so the overview doesn't get crowded. */
    pinned: { type: 'boolean', default: false },

    /** Markdown excerpt cached for list rendering and AI context
     *  injection. Recomputed from body on save (first 280 chars). */
    excerpt: { type: 'text' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['category'] },
    { columns: ['status'] },
    { columns: ['collectionId'] },
    { columns: ['pinned'] },
  ]
}
