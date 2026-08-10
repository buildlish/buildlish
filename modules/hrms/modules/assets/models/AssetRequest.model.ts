import { BaseModel, Model } from '@buildlish/core'

/**
 * AssetRequest — an employee's self-service ask for an asset outside
 * the automatic provisioning rules ("I need a second monitor",
 * "SIM top-up", "external HDD for the field job"). Goes through
 * manager + IT approval unless auto-approvable per rule.
 */
@Model({
  tableName: 'hr_asset_requests',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Employee-initiated request for an additional or replacement asset.',
    module: 'hrms.assets',
    nameField: 'code',
    summaryFields: ['code', 'requesterEmployeeId', 'assetCategoryId', 'urgency', 'state'],
  },
})
export class AssetRequest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    requesterEmployeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    assetCategoryId: { type: 'uuid', required: true, reference: { table: 'hr_asset_categories', field: 'id', onDelete: 'RESTRICT' } },
    preferredModel: { type: 'string', length: 200 },
    quantity: { type: 'integer', default: 1 },
    justification: { type: 'text' },
    urgency: {
      type: 'enum',
      enumName: 'hr_asset_request_urgency_enum',
      enum: ['low', 'normal', 'high', 'urgent', 'blocking'],
      default: 'normal',
    },
    neededByDate: { type: 'date' },

    // Cost
    budgetAmount: { type: 'decimal', precision: 18, scale: 2 },
    budgetCurrencyCode: { type: 'string', length: 10 },
    quotedAmount: { type: 'decimal', precision: 18, scale: 2 },
    finalAmount: { type: 'decimal', precision: 18, scale: 2 },

    // Approvals
    managerApprovedAt: { type: 'datetime' },
    managerApprovedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    itApprovedAt: { type: 'datetime' },
    itApprovedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    financeApprovedAt: { type: 'datetime' },
    rejectedAt: { type: 'datetime' },
    rejectedReason: { type: 'text' },

    // Fulfilment
    procurementReference: { type: 'string', length: 200 },
    assignedAssetId: { type: 'uuid', reference: { table: 'hr_assets', field: 'id', onDelete: 'SET NULL' } },
    createdAssignmentId: { type: 'uuid', reference: { table: 'hr_asset_assignments', field: 'id', onDelete: 'SET NULL' } },

    aiSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    aiApprovalRecommendation: {
      type: 'enum',
      enumName: 'hr_asset_request_ai_reco_enum',
      enum: ['approve', 'approve_with_downgrade', 'flag_for_review', 'reject'],
    },
    aiRationale: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_asset_request_state_enum',
      enum: ['draft', 'submitted', 'awaiting_manager', 'awaiting_it', 'awaiting_finance', 'awaiting_procurement', 'fulfilled', 'rejected', 'cancelled'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['requesterEmployeeId'] },
    { columns: ['assetCategoryId'] },
    { columns: ['state'] },
    { columns: ['urgency'] },
  ]
}
