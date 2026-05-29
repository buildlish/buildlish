import { BaseModel, Model } from '@buildlish/core'

/**
 * UtmCampaign — a specific named campaign with budget, dates, targets,
 * spend, and attributed revenue. The *what* of the marketing push.
 *
 * Beats Odoo's `utm.campaign` and HubSpot campaigns:
 *   - Native integration with marketing_campaigns (the strategic
 *     campaign in the marketing module) via `marketingCampaignId`.
 *   - Native sales-team and analytic-account linkage so revenue from
 *     this campaign flows into the right cost center / book.
 *   - Multi-touch attribution-aware: `attributionModel` controls
 *     whether reports credit the first-touch, last-touch, linear, U-
 *     shaped, or time-decay model when summarising sales.
 */
@Model({
  tableName: 'ops_utm_campaigns',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class UtmCampaign extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 100, unique: true },        // 'spring_sale_2026','q2_launch'
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    slug: { type: 'string', length: 200 },                                      // URL-safe

    campaignKind: {
      type: 'enum',
      enumName: 'ops_utm_campaign_kind_enum',
      enum: ['brand_awareness', 'demand_generation', 'lead_generation', 'product_launch', 'seasonal_sale', 'event', 'webinar', 'rebrand', 'retention', 'reactivation', 'partner_co_marketing', 'organic_content', 'sponsorship', 'experiment', 'other'],
      required: true,
      default: 'lead_generation',
    },

    // ─── Bonds ─────────────────────────────────────────────────────
    marketingCampaignId: { type: 'uuid', reference: { table: 'marketing_campaigns', field: 'id', onDelete: 'SET NULL' } },
    parentCampaignId: { type: 'uuid', reference: { table: 'ops_utm_campaigns', field: 'id', onDelete: 'SET NULL' } },          // sub-campaign tree
    parentPath: { type: 'string', length: 1000 },
    salesTeamId: { type: 'uuid', reference: { table: 'ops_sales_teams', field: 'id', onDelete: 'SET NULL' } },                  // which team owns it
    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },      // analytic tag for revenue posting

    // ─── Dates ─────────────────────────────────────────────────────
    startDate: { type: 'date' },
    endDate: { type: 'date' },

    // ─── Budget / spend ────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    plannedBudget: { type: 'decimal', precision: 24, scale: 6 },
    committedSpend: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    actualSpend: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    remainingBudget: { type: 'decimal', precision: 24, scale: 6 },
    targetCpa: { type: 'decimal', precision: 18, scale: 4 },                    // cost per acquisition
    targetRoas: { type: 'decimal', precision: 9, scale: 4 },                    // target return on ad spend

    // ─── Targets ───────────────────────────────────────────────────
    targetLeads: { type: 'integer' },
    targetMqls: { type: 'integer' },
    targetSqls: { type: 'integer' },
    targetClosedDeals: { type: 'integer' },
    targetRevenue: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Actuals (cached) ──────────────────────────────────────────
    visits: { type: 'integer', default: 0 },
    leads: { type: 'integer', default: 0 },
    mqls: { type: 'integer', default: 0 },
    sqls: { type: 'integer', default: 0 },
    closedDeals: { type: 'integer', default: 0 },
    revenue: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    cpa: { type: 'decimal', precision: 18, scale: 4 },
    roas: { type: 'decimal', precision: 9, scale: 4 },
    conversionRate: { type: 'decimal', precision: 5, scale: 4 },

    // ─── Attribution ──────────────────────────────────────────────
    attributionModel: {
      type: 'enum',
      enumName: 'ops_utm_campaign_attribution_model_enum',
      enum: ['last_touch', 'first_touch', 'linear', 'u_shaped', 'w_shaped', 'time_decay', 'data_driven'],
      default: 'last_touch',
    },

    // ─── Targeting / segmentation ─────────────────────────────────
    targetCountries: { type: 'jsonb' },                                         // ['SA','AE','EG']
    targetAudienceTags: { type: 'jsonb' },
    targetProductCategoryCodes: { type: 'jsonb' },

    // ─── State ─────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'ops_utm_campaign_state_enum',
      enum: ['draft', 'planning', 'in_review', 'approved', 'active', 'paused', 'completed', 'cancelled', 'archived'],
      required: true,
      default: 'draft',
    },

    // ─── Auto-tagging URL builder ─────────────────────────────────
    landingPageUrl: { type: 'string', length: 500 },
    autoTaggingTemplate: { type: 'jsonb' },                                     // {appendQuery, hashUtm:true}

    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'startDate'] },
    { columns: ['salesTeamId'] },
    { columns: ['marketingCampaignId'] },
    { columns: ['parentCampaignId'] },
    { columns: ['ownerUserId'] },
  ]
}
