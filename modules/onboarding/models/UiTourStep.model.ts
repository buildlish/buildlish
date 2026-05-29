import { BaseModel, Model } from '@buildlish/core'

/**
 * UiTourStep — one step in a UiTour. Normalised out of `UiTour.steps`
 * for queryability (e.g. "show me every step that mentions field X")
 * and to record per-user step state.
 *
 * Each step:
 *   - targets a selector on the current page
 *   - renders body text in a tooltip beside the target
 *   - optionally auto-advances after `dwellMs` ms
 *   - optionally `runAction` (click / fill / scroll) for guided demos
 */
@Model({
  tableName: 'ui_tour_steps',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false,
})
export class UiTourStep extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    tourId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ui_tours', field: 'id', onDelete: 'CASCADE' },
    },
    sequence: { type: 'integer', required: true },

    // Tooltip
    title: { type: 'string', length: 200 },
    body: { type: 'text', required: true },
    confirmLabel: { type: 'string', length: 50, default: 'Next' },

    // Target
    selector: { type: 'string', length: 500 }, // CSS selector
    selectorFallback: { type: 'string', length: 500 }, // if primary not found
    routeHint: { type: 'string', length: 500 }, // hash route the user should be on

    // Behaviour
    placement: {
      type: 'enum',
      enumName: 'ui_tour_step_placement_enum',
      enum: ['top', 'bottom', 'left', 'right', 'auto', 'center'],
      default: 'auto',
    },
    autoAdvance: { type: 'boolean', default: false },
    dwellMs: { type: 'integer' },
    waitForSelector: { type: 'boolean', default: true }, // poll until target exists

    // Optional automated demonstration
    runAction: { type: 'jsonb' }, // { kind: 'click' | 'fill' | 'scroll', value? }

    // Per-user state — rolled up from sessions
    timesShown: { type: 'integer', default: 0 },
    timesCompleted: { type: 'integer', default: 0 },
    timesSkipped: { type: 'integer', default: 0 },
  }

  static indexes = [
    { columns: ['tourId', 'sequence'], name: 'idx_ui_tour_step_order' },
  ]
}
