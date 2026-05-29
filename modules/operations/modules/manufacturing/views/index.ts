/** Manufacturing views — Recipes, Workstations, Production Runs. */
type FM = Record<string, any>
const auto = (id: string, model: string, f: FM, opts?: { kanban?: string; orderBy?: string[] }) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: 'manufacturing', is_default: true,
      definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (f.code ? ['code'] : f.name ? ['name'] : ['-createdAt']), fields: f } },
    { id: `${id}.form`, name: id, model, type: 'form', module: 'manufacturing', is_default: true,
      definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: f,
        layout: { tabs: [{ name: 'mfg.tab.details', groups: [{ columns: 2, fields: Object.keys(f) }] }] } } },
  ]
  if (opts?.kanban) {
    out.push({ id: `${id}.kanban`, name: id, model, type: 'kanban', module: 'manufacturing', is_default: false,
      definition: { id: `${id}.kanban`, name: id, type: 'kanban', model, groupBy: opts.kanban, limit: 30, fields: f,
        card: { header: f.name ? 'name' : 'code', bodyFields: Object.keys(f).slice(1, 5) } } })
  }
  return out
}

const recipeFields: FM = {
  code: { type: 'string', string: 'mfg.field.code' }, name: { type: 'string', string: 'mfg.field.name' },
  productTemplateId: { type: 'many2one', string: 'mfg.field.product_template', reference: 'ops_product_templates' },
  variantId: { type: 'many2one', string: 'mfg.field.variant', reference: 'ops_product_variants' },
  outputQty: { type: 'decimal', string: 'mfg.field.output_qty' }, uomCode: { type: 'string', string: 'mfg.field.uom_code' },
  recipeKind: { type: 'enum', string: 'mfg.field.recipe_kind' }, phantomKind: { type: 'enum', string: 'mfg.field.phantom_kind' },
  version: { type: 'string', string: 'mfg.field.version' }, isActive: { type: 'boolean', string: 'mfg.field.active' },
  effectiveFrom: { type: 'date', string: 'mfg.field.effective_from' }, effectiveTo: { type: 'date', string: 'mfg.field.effective_to' },
  expectedYieldPct: { type: 'decimal', string: 'mfg.field.expected_yield_pct' }, scrapPct: { type: 'decimal', string: 'mfg.field.scrap_pct' },
  standardLeadHours: { type: 'decimal', string: 'mfg.field.standard_lead_hours' }, standardCost: { type: 'decimal', string: 'mfg.field.standard_cost' },
  warehouseId: { type: 'many2one', string: 'mfg.field.warehouse', reference: 'ops_warehouses' },
  workstationId: { type: 'many2one', string: 'mfg.field.workstation', reference: 'ops_workstations' },
  subcontractorId: { type: 'many2one', string: 'mfg.field.subcontractor', reference: 'contacts' },
  description: { type: 'text', string: 'mfg.field.description' },
}

const recipeLineFields: FM = {
  recipeId: { type: 'many2one', string: 'mfg.field.recipe', reference: 'ops_recipes' },
  sequence: { type: 'integer', string: 'mfg.field.sequence' },
  componentVariantId: { type: 'many2one', string: 'mfg.field.component', reference: 'ops_product_variants' },
  qtyPerOutput: { type: 'decimal', string: 'mfg.field.qty_per_output' }, uomCode: { type: 'string', string: 'mfg.field.uom_code' },
  consumptionMode: { type: 'enum', string: 'mfg.field.consumption_mode' }, scrapPct: { type: 'decimal', string: 'mfg.field.scrap_pct' },
  standardUnitCost: { type: 'decimal', string: 'mfg.field.standard_unit_cost' }, standardLineCost: { type: 'decimal', string: 'mfg.field.standard_line_cost' },
  operationStepId: { type: 'many2one', string: 'mfg.field.operation_step', reference: 'ops_operation_steps' },
}

const byproductFields: FM = {
  recipeId: { type: 'many2one', string: 'mfg.field.recipe', reference: 'ops_recipes' },
  variantId: { type: 'many2one', string: 'mfg.field.variant', reference: 'ops_product_variants' },
  productKind: { type: 'enum', string: 'mfg.field.product_kind' }, qtyPerOutput: { type: 'decimal', string: 'mfg.field.qty_per_output' },
  valueAllocationMode: { type: 'enum', string: 'mfg.field.value_allocation_mode' }, valuePct: { type: 'decimal', string: 'mfg.field.value_pct' },
  standardUnitValue: { type: 'decimal', string: 'mfg.field.standard_unit_value' },
}

const operationStepFields: FM = {
  recipeId: { type: 'many2one', string: 'mfg.field.recipe', reference: 'ops_recipes' },
  code: { type: 'string', string: 'mfg.field.code' }, name: { type: 'string', string: 'mfg.field.name' },
  sequence: { type: 'integer', string: 'mfg.field.sequence' },
  workstationId: { type: 'many2one', string: 'mfg.field.workstation', reference: 'ops_workstations' },
  cycleTimeMode: { type: 'enum', string: 'mfg.field.cycle_time_mode' },
  cycleTimeMinutesPerUnit: { type: 'decimal', string: 'mfg.field.cycle_time_per_unit' },
  setupTimeMinutes: { type: 'decimal', string: 'mfg.field.setup_time' },
  standardLaborCostPerHour: { type: 'decimal', string: 'mfg.field.labor_cost' },
  standardOverheadCostPerHour: { type: 'decimal', string: 'mfg.field.overhead_cost' },
  isOptional: { type: 'boolean', string: 'mfg.field.is_optional' }, isQualityGate: { type: 'boolean', string: 'mfg.field.is_quality_gate' },
}

const workstationFields: FM = {
  code: { type: 'string', string: 'mfg.field.code' }, name: { type: 'string', string: 'mfg.field.name' },
  workstationKind: { type: 'enum', string: 'mfg.field.workstation_kind' },
  warehouseId: { type: 'many2one', string: 'mfg.field.warehouse', reference: 'ops_warehouses' },
  state: { type: 'enum', string: 'mfg.field.state' },
  parallelSlots: { type: 'integer', string: 'mfg.field.parallel_slots' },
  capacityPerHour: { type: 'decimal', string: 'mfg.field.capacity_per_hour' },
  efficiencyPct: { type: 'decimal', string: 'mfg.field.efficiency_pct' },
  costingMode: { type: 'enum', string: 'mfg.field.costing_mode' },
  costPerHour: { type: 'decimal', string: 'mfg.field.cost_per_hour' },
  rollingOeePct: { type: 'decimal', string: 'mfg.field.oee_pct', readonly: true },
  isAvailableForScheduling: { type: 'boolean', string: 'mfg.field.is_available' },
}

const productionRunFields: FM = {
  code: { type: 'string', string: 'mfg.field.code' }, name: { type: 'string', string: 'mfg.field.name' },
  recipeId: { type: 'many2one', string: 'mfg.field.recipe', reference: 'ops_recipes' },
  productTemplateId: { type: 'many2one', string: 'mfg.field.product_template', reference: 'ops_product_templates' },
  variantId: { type: 'many2one', string: 'mfg.field.variant', reference: 'ops_product_variants' },
  targetQty: { type: 'decimal', string: 'mfg.field.target_qty' },
  producedQty: { type: 'decimal', string: 'mfg.field.produced_qty', readonly: true },
  goodQty: { type: 'decimal', string: 'mfg.field.good_qty', readonly: true },
  scrapQty: { type: 'decimal', string: 'mfg.field.scrap_qty', readonly: true },
  yieldPct: { type: 'decimal', string: 'mfg.field.yield_pct', readonly: true },
  uomCode: { type: 'string', string: 'mfg.field.uom_code' },
  warehouseId: { type: 'many2one', string: 'mfg.field.warehouse', reference: 'ops_warehouses' },
  runMode: { type: 'enum', string: 'mfg.field.run_mode' }, priority: { type: 'enum', string: 'mfg.field.priority' },
  plannedStartAt: { type: 'datetime', string: 'mfg.field.planned_start' },
  actualCompletedAt: { type: 'datetime', string: 'mfg.field.actual_completed', readonly: true },
  state: { type: 'enum', string: 'mfg.field.state' },
  salesOrderId: { type: 'many2one', string: 'mfg.field.sales_order', reference: 'ops_sales_orders' },
  subcontractorId: { type: 'many2one', string: 'mfg.field.subcontractor', reference: 'contacts' },
  plannedMaterialCost: { type: 'decimal', string: 'mfg.field.planned_material_cost' },
  actualMaterialCost: { type: 'decimal', string: 'mfg.field.actual_material_cost', readonly: true },
  wipValue: { type: 'decimal', string: 'mfg.field.wip_value', readonly: true },
  notes: { type: 'text', string: 'mfg.field.notes' },
}

const runStepFields: FM = {
  runId: { type: 'many2one', string: 'mfg.field.run', reference: 'ops_production_runs' },
  operationStepId: { type: 'many2one', string: 'mfg.field.operation_step', reference: 'ops_operation_steps' },
  sequence: { type: 'integer', string: 'mfg.field.sequence' }, name: { type: 'string', string: 'mfg.field.name' },
  workstationId: { type: 'many2one', string: 'mfg.field.workstation', reference: 'ops_workstations' },
  state: { type: 'enum', string: 'mfg.field.state' },
  plannedStartAt: { type: 'datetime', string: 'mfg.field.planned_start' },
  actualStartedAt: { type: 'datetime', string: 'mfg.field.actual_started', readonly: true },
  actualCompletedAt: { type: 'datetime', string: 'mfg.field.actual_completed', readonly: true },
}

const consumptionFields: FM = {
  runId: { type: 'many2one', string: 'mfg.field.run', reference: 'ops_production_runs' },
  variantId: { type: 'many2one', string: 'mfg.field.variant', reference: 'ops_product_variants' },
  qty: { type: 'decimal', string: 'mfg.field.qty' }, unitCost: { type: 'decimal', string: 'mfg.field.unit_cost' },
  totalCost: { type: 'decimal', string: 'mfg.field.total_cost' },
  consumedAt: { type: 'datetime', string: 'mfg.field.consumed_at' },
}

const subcontractFields: FM = {
  code: { type: 'string', string: 'mfg.field.code' },
  productionRunId: { type: 'many2one', string: 'mfg.field.run', reference: 'ops_production_runs' },
  subcontractorId: { type: 'many2one', string: 'mfg.field.subcontractor', reference: 'contacts' },
  state: { type: 'enum', string: 'mfg.field.state' },
  purchaseOrderId: { type: 'many2one', string: 'mfg.field.purchase_order', reference: 'ops_purchase_orders' },
  notes: { type: 'text', string: 'mfg.field.notes' },
}

export const allManufacturingViews = [
  ...auto('recipe', 'Recipe', recipeFields, { kanban: 'recipeKind' }),
  ...auto('recipeline', 'RecipeLine', recipeLineFields),
  ...auto('recipebyproduct', 'RecipeByproduct', byproductFields),
  ...auto('operationstep', 'OperationStep', operationStepFields),
  ...auto('workstation', 'Workstation', workstationFields, { kanban: 'state' }),
  ...auto('productionrun', 'ProductionRun', productionRunFields, { kanban: 'state' }),
  ...auto('productionrunstep', 'ProductionRunStep', runStepFields, { kanban: 'state' }),
  ...auto('productionrunconsumption', 'ProductionRunConsumption', consumptionFields),
  ...auto('subcontractrun', 'SubcontractRun', subcontractFields),
]

export { allManufacturingViews as allViews }
