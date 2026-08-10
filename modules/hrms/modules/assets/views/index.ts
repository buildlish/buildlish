type FieldMap = Record<string, any>
type KanbanOpts = { groupBy: string; cardFields?: string[]; header?: string; subtitle?: string }
const auto = (id: string, model: string, cols: FieldMap, opts?: { orderBy?: string[]; filters?: any[]; actions?: string[]; kanban?: KanbanOpts }) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.assets', is_default: true, definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, orderBy: opts?.orderBy ?? (cols.code ? ['code'] : ['-createdAt']), fields: cols, filters: opts?.filters } },
    { id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.assets', is_default: true, definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, ...(opts?.actions ? { header: { actions: opts.actions } } : {}), fields: cols, layout: { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] } } },
  ]
  if (opts?.kanban) {
    const k = opts.kanban; const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5); const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({ id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.assets', is_default: false, definition: { id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model, groupBy: k.groupBy, limit: 30, fields: kanbanCols, card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) } } })
  }
  return out
}

export const allHrmsAssetsViews = [
  ...auto('hracat', 'AssetCategory', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' }, kind: { type: 'enum', string: 'Kind' },
    isPhysical: { type: 'boolean', string: 'Physical' }, isDigital: { type: 'boolean', string: 'Digital' },
    refreshCycleMonths: { type: 'integer', string: 'Refresh (mo)' }, typicalUnitCost: { type: 'decimal', string: 'Unit cost' },
    depreciationMethod: { type: 'enum', string: 'Deprec.' }, depreciationMonths: { type: 'integer', string: 'Deprec (mo)' },
    isActive: { type: 'boolean', string: 'Active' },
  }, { orderBy: ['kind', 'sequence'], kanban: { groupBy: 'kind', cardFields: ['name', 'refreshCycleMonths', 'typicalUnitCost'], header: 'name', subtitle: 'kind' } }),
  ...auto('hrarule', 'AssetProvisioningRule', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' },
    targetJobPositionId: { type: 'many2one', string: 'Role', reference: 'hr_job_positions' },
    targetDepartmentId: { type: 'many2one', string: 'Dept', reference: 'hr_departments' },
    targetBranchId: { type: 'many2one', string: 'Branch', reference: 'hr_branches' },
    targetWorkMode: { type: 'enum', string: 'Mode' },
    assetCategoryId: { type: 'many2one', string: 'Category', reference: 'hr_asset_categories' },
    preferredModel: { type: 'string', string: 'Model' }, minQuantity: { type: 'integer', string: 'Qty' },
    provisionOnEvent: { type: 'enum', string: 'On' }, autoAssignEnabled: { type: 'boolean', string: 'Auto' },
    requiresManagerApproval: { type: 'boolean', string: 'Mgr appr' }, requiresItApproval: { type: 'boolean', string: 'IT appr' },
    isActive: { type: 'boolean', string: 'Active' },
  }),
  ...auto('hrasset', 'Asset', {
    code: { type: 'string', string: 'Code' }, assetTag: { type: 'string', string: 'Tag' },
    assetCategoryId: { type: 'many2one', string: 'Category', reference: 'hr_asset_categories' },
    manufacturer: { type: 'string', string: 'Mfr' }, model: { type: 'string', string: 'Model' }, serialNumber: { type: 'string', string: 'Serial' },
    imei: { type: 'string', string: 'IMEI' }, macAddress: { type: 'string', string: 'MAC' },
    licenseKey: { type: 'string', string: 'License' },
    purchasedAt: { type: 'date', string: 'Purchased' }, purchaseAmount: { type: 'decimal', string: 'Cost' }, purchaseCurrency: { type: 'string', string: 'Curr' },
    warrantyEndsOn: { type: 'date', string: 'Warranty ends' }, depreciationBookValue: { type: 'decimal', string: 'Book value' },
    currentEmployeeId: { type: 'many2one', string: 'Holder', reference: 'hr_employees' },
    condition: { type: 'enum', string: 'Condition' }, location: { type: 'string', string: 'Location' },
    nextRefreshDueOn: { type: 'date', string: 'Refresh due' }, aiRefreshRecommendedAt: { type: 'datetime', string: 'AI refresh flag', readonly: true },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'assigned',    name: 'Assigned',      domain: [['state', '=', 'assigned']] },
      { id: 'available',   name: 'Available',     domain: [['state', '=', 'available']] },
      { id: 'refresh',     name: 'Refresh due',   domain: [['nextRefreshDueOn', '<=', '{today_plus_90}']] },
      { id: 'lost',        name: 'Lost / stolen', domain: [['state', 'in', ['lost', 'stolen']]] },
    ],
    kanban: { groupBy: 'state', cardFields: ['code', 'manufacturer', 'model', 'serialNumber', 'currentEmployeeId'], header: 'code', subtitle: 'model' },
  }),
  ...auto('hrassign', 'AssetAssignment', {
    code: { type: 'string', string: 'Code' },
    assetId: { type: 'many2one', string: 'Asset', reference: 'hr_assets' },
    employeeId: { type: 'many2one', string: 'Employee', reference: 'hr_employees' },
    assignmentReason: { type: 'enum', string: 'Reason' },
    issuedAt: { type: 'datetime', string: 'Issued', readonly: true }, returnDueAt: { type: 'datetime', string: 'Return due' },
    conditionOnIssue: { type: 'enum', string: 'Cond in' }, conditionOnReturn: { type: 'enum', string: 'Cond out' },
    employeeAcknowledgedAt: { type: 'datetime', string: 'Acknowledged', readonly: true },
    returnedAt: { type: 'datetime', string: 'Returned', readonly: true },
    damageChargeAmount: { type: 'decimal', string: 'Damage $' },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-issuedAt'],
    filters: [
      { id: 'mine',        name: 'Mine',         domain: [['employeeId', '=', '{me}']] },
      { id: 'in_use',      name: 'In use',       domain: [['state', 'in', ['issued', 'in_use']]] },
      { id: 'return_due',  name: 'Return due',   domain: [['state', 'in', ['return_due', 'return_overdue']]] },
      { id: 'unack',       name: 'Not acknowledged', domain: [['employeeAcknowledgedAt', '=', null], ['state', '=', 'issued']] },
    ],
    actions: ['action_issue', 'action_mark_returned'],
    kanban: { groupBy: 'state', cardFields: ['code', 'assetId', 'employeeId', 'issuedAt', 'returnDueAt'], header: 'code', subtitle: 'employeeId' },
  }),
  ...auto('hrareq', 'AssetRequest', {
    code: { type: 'string', string: 'Code' },
    requesterEmployeeId: { type: 'many2one', string: 'Requester', reference: 'hr_employees' },
    assetCategoryId: { type: 'many2one', string: 'Category', reference: 'hr_asset_categories' },
    preferredModel: { type: 'string', string: 'Model' }, quantity: { type: 'integer', string: 'Qty' },
    urgency: { type: 'enum', string: 'Urgency' }, neededByDate: { type: 'date', string: 'Needed by' },
    justification: { type: 'text', string: 'Justification' },
    aiApprovalRecommendation: { type: 'enum', string: 'AI reco', readonly: true },
    aiRationale: { type: 'text', string: 'AI rationale', readonly: true },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'mine',           name: 'Mine',              domain: [['requesterEmployeeId', '=', '{me}']] },
      { id: 'awaiting_mgr',   name: 'Awaiting manager',  domain: [['state', '=', 'awaiting_manager']] },
      { id: 'awaiting_it',    name: 'Awaiting IT',       domain: [['state', '=', 'awaiting_it']] },
      { id: 'blocking',       name: 'Blocking',          domain: [['urgency', '=', 'blocking']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['code', 'requesterEmployeeId', 'assetCategoryId', 'urgency'], header: 'code', subtitle: 'requesterEmployeeId' },
  }),
]
export { allHrmsAssetsViews as allViews }
