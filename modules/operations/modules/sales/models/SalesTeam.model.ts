import { BaseModel, Model } from '@buildlish/core'

/**
 * SalesTeam — a sales unit (territory, segment, region, or vertical
 * pod). Source of truth for pipeline ownership, quota allocation,
 * commission scoping, dashboard rollups, and analytical accounting.
 *
 * Modern improvements over Odoo `crm.team` and HubSpot Teams:
 *   - First-class CRM pipeline stages live here (not split across
 *     Lead/Opportunity/Order models), so the dashboards roll up by
 *     team without joining N models.
 *   - `analyticAccountId` ties every order, commission accrual, and
 *     campaign attributed to the team into a single GL analytic
 *     dimension — finance gets revenue-per-team reports for free.
 *   - Role-based memberships in `members` jsonb (AE/SDR/manager) so
 *     commission plans can scope by role without a second join table.
 *   - Quota engine: `quotaCadence` + `quotaForecastMethod` make this
 *     usable as both an SMB CRM and an enterprise sales-ops tool.
 */
@Model({
  tableName: 'ops_sales_teams',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SalesTeam extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    slug: { type: 'string', length: 200 },
    description: { type: 'text' },

    teamKind: {
      type: 'enum',
      enumName: 'ops_sales_team_kind_enum',
      enum: ['direct_sales', 'inside_sales', 'field_sales', 'channel_partners', 'sdr_outbound', 'bdr_inbound', 'account_management', 'customer_success', 'self_serve', 'tele_sales', 'e_commerce', 'enterprise', 'mid_market', 'smb', 'vertical_pod'],
      required: true,
      default: 'direct_sales',
    },

    // ─── Org & members ─────────────────────────────────────────────
    parentTeamId: { type: 'uuid', reference: { table: 'ops_sales_teams', field: 'id', onDelete: 'SET NULL' } },
    parentPath: { type: 'string', length: 1000 },
    leaderUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    members: { type: 'jsonb' },
    /**
     * [{ userId, roleCode:'AE'|'SDR'|'BDR'|'manager'|'cs', startDate, allocationPct, isPrimary }]
     */
    memberCount: { type: 'integer', default: 0 },

    // ─── Territory / scope ────────────────────────────────────────
    territoryCountries: { type: 'jsonb' },                                      // ['SA','AE','EG']
    territoryRegions: { type: 'jsonb' },                                        // ['EMEA','APAC']
    industryFocusCodes: { type: 'jsonb' },                                      // ['saas','manufacturing']
    customerSegmentCodes: { type: 'jsonb' },                                    // ['enterprise','smb']
    productCategoryCodes: { type: 'jsonb' },

    // ─── Pipeline configuration ───────────────────────────────────
    // Pipelines and stages live in crm_pipelines / crm_stages — the
    // canonical normalized entities (industry-agnostic: sales,
    // recruiting, real-estate, etc.). The team points at its default
    // pipeline; CrmLead can override per-deal.
    defaultPipelineId: { type: 'uuid', reference: { table: 'crm_pipelines', field: 'id', onDelete: 'SET NULL' } },
    autoAssignLeads: { type: 'boolean', default: false },
    assignmentRule: {
      type: 'enum',
      enumName: 'ops_sales_team_assignment_rule_enum',
      enum: ['round_robin', 'load_balanced', 'territory_match', 'industry_match', 'highest_score', 'manual'],
      default: 'round_robin',
    },

    // ─── Quota & forecast ─────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    quotaAmount: { type: 'decimal', precision: 24, scale: 6 },
    quotaCadence: {
      type: 'enum',
      enumName: 'ops_sales_team_quota_cadence_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual'],
      default: 'quarterly',
    },
    quotaForecastMethod: {
      type: 'enum',
      enumName: 'ops_sales_team_forecast_method_enum',
      enum: ['weighted_by_stage_probability', 'best_case', 'commit', 'pipeline_velocity', 'ai_model'],
      default: 'weighted_by_stage_probability',
    },

    // ─── Live metrics (cached) ────────────────────────────────────
    openOpportunityCount: { type: 'integer', default: 0 },
    openPipelineAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    weightedForecastAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    closedWonMtd: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    closedWonQtd: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    closedWonYtd: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    quotaAttainmentPct: { type: 'decimal', precision: 9, scale: 4 },
    avgDealSize: { type: 'decimal', precision: 24, scale: 6 },
    avgSalesCycleDays: { type: 'decimal', precision: 9, scale: 2 },
    winRatePct: { type: 'decimal', precision: 5, scale: 2 },

    // ─── Analytical accounting linkage ────────────────────────────
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // ─── Commission defaults (resolved by sales-commission) ───────
    defaultCommissionPlanCode: { type: 'string', length: 60 },
    sdrCommissionPlanCode: { type: 'string', length: 60 },
    managerOverridePct: { type: 'decimal', precision: 9, scale: 4 },

    // ─── Branding ──────────────────────────────────────────────────
    color: { type: 'string', length: 20 },
    iconName: { type: 'string', length: 60 },

    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentTeamId'] },
    { columns: ['leaderUserId'] },
    { columns: ['analyticAccountId'] },
    { columns: ['defaultPipelineId'] },
    { columns: ['isActive', 'teamKind'] },
  ]
}
