import { BaseModel, Model } from '@buildlish/core'

/**
 * UiTour — a step-by-step in-app walkthrough that highlights real
 * UI elements while the consultant explains them in text.
 *
 * Triggered after provisioning ("now I'll show you how to create
 * your first lead") and also on demand when the user asks the
 * consultant "how do I X" — the consultant looks up the matching
 * tour and pushes it to the user's frontend via WebSocket.
 *
 * Each step targets a CSS selector + viewport hint; the frontend
 * draws a spotlight overlay and renders the body text in a tooltip.
 * Steps can also `runAction` (e.g. "click for them") for fully
 * automated demos.
 */
@Model({
  tableName: 'ui_tours',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class UiTour extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 100, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Audience — which industries / niches benefit from this tour
    industries: { type: 'jsonb', default: [] }, // [] for any
    niches: { type: 'jsonb', default: [] },

    // Surface this tour applies to (deep link)
    landingUrl: { type: 'string', length: 500 }, // "#/crm/leads"
    landingModule: { type: 'string', length: 100 },

    // Trigger hints — the consultant searches by these keywords when
    // the user asks "how do I X"
    triggerKeywords: { type: 'jsonb', default: [] },

    // Required modules — tour is hidden if a module isn't installed
    requiresModules: { type: 'jsonb', default: [] },

    // Tour body — array of step objects (also normalised into the
    // ui_tour_steps table for queryability, but kept here as the
    // canonical authoring artefact)
    steps: { type: 'jsonb', default: [] },

    // Stats
    timesStarted: { type: 'integer', default: 0 },
    timesCompleted: { type: 'integer', default: 0 },

    // Authoring
    author: { type: 'string', length: 200 },
    source: {
      type: 'enum',
      enumName: 'ui_tour_source_enum',
      enum: ['system', 'module', 'tenant', 'ai_generated'],
      default: 'system',
    },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['landingModule'] },
  ]
}
