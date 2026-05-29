import { BaseModel, Model, type FieldDefinition } from '@buildlish/core'

/**
 * AppCategory — admin-editable taxonomy for the app launcher.
 *
 * Replaces the previously hardcoded SYSTEM_CATEGORIES set + CATEGORY_META
 * map that lived in three React files. Each `modules.category` value
 * references one of these rows by `code`.
 *
 *  - `kind: 'workspace'`  → renders as its own top-level tile.
 *  - `kind: 'system'`     → folded into the "System & Tools" tile.
 *  - `kind: 'hidden'`     → category and all its modules are hidden
 *                            from the launcher entirely.
 *
 * The category palette (`icon`, `color`) is seeded with sensible
 * defaults by ModuleLoader the first time a manifest references a new
 * category code, but admin edits are NEVER overwritten on subsequent
 * boots — operators can rename / restyle freely.
 */
@Model({
  tableName: 'app_categories',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
})
export class AppCategory extends BaseModel {
  static schema: Record<string, FieldDefinition> = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    /** Stable key referenced by `modules.category`. */
    code: { type: 'string', length: 50, required: true, unique: true },
    /** Display label shown on the launcher tile. */
    name: { type: 'string', length: 100, required: true },
    /** Lucide icon name. */
    icon: { type: 'string', length: 50 },
    /** Hex tile / icon-background colour. */
    color: { type: 'string', length: 20 },
    /** Tailwind gradient classes for the tile glow (legacy CATEGORY_META). */
    hue: { type: 'string', length: 100 },
    /** Lower = earlier in the launcher grid. */
    sequence: { type: 'integer', default: 100 },
    /** Routing:
     *   - 'workspace' → top-level tile
     *   - 'system'    → folded under "System & Tools"
     *   - 'hidden'    → not shown at all
     */
    kind: {
      type: 'enum',
      enumName: 'app_category_kind_enum',
      enum: ['workspace', 'system', 'hidden'],
      default: 'workspace',
      required: true,
    },
    /** Bento tile size in the launcher grid.
     *   - 'hero'   → 2×2 (one per grid)
     *   - 'tall'   → 1×2 (a few per grid)
     *   - 'normal' → 1×1
     *   - 'auto'   → renderer decides from sort position (legacy behaviour:
     *                first = hero, second = tall, rest = normal)
     *
     * Admins flip individual categories to pin layout decisions without
     * relying on row-count tiebreakers. Defaults to 'auto' so existing
     * data renders unchanged.
     */
    span: {
      type: 'enum',
      enumName: 'app_category_span_enum',
      enum: ['hero', 'tall', 'normal', 'auto'],
      default: 'auto',
      required: true,
    },
    description: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['kind'] },
    { columns: ['sequence'] },
  ]
}
