import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * FsmWorkOrder — the unit of field service work. Created from a sales
 * order, support ticket, or service contract; carries the customer,
 * location, scheduled window, assigned technician(s), and outcome.
 */
@Model({
  tableName: 'fsm_work_orders',
  timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true,
})
export class FsmWorkOrder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', length: 200 },
    description: { type: 'text' },

    workKind: {
      type: 'enum',
      enumName: 'fsm_work_order_kind_enum',
      enum: ['install', 'repair', 'maintenance', 'inspection', 'survey', 'removal', 'emergency', 'training', 'audit', 'warranty', 'other'],
      required: true, default: 'repair',
    },
    priority: {
      type: 'enum', enumName: 'fsm_work_order_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent', 'emergency'],
      default: 'normal',
    },

    // ─── Customer / site ───────────────────────────────────────────
    customerContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerCompanyId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    siteName: { type: 'string', length: 200 },
    siteAddressLine1: { type: 'string', length: 200 },
    siteAddressLine2: { type: 'string', length: 200 },
    siteCity: { type: 'string', length: 100 },
    siteState: { type: 'string', length: 100 },
    sitePostalCode: { type: 'string', length: 20 },
    siteCountryCode: { type: 'string', length: 2 },
    siteLatitude: { type: 'decimal', precision: 10, scale: 7 },
    siteLongitude: { type: 'decimal', precision: 10, scale: 7 },
    siteAccessNotes: { type: 'text' },

    // ─── Source ────────────────────────────────────────────────────
    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    helpdeskTicketId: { type: 'uuid', reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'SET NULL' } },
    serviceContractId: { type: 'uuid', reference: { table: 'fsm_service_contracts', field: 'id', onDelete: 'SET NULL' } },

    // ─── Asset on site ─────────────────────────────────────────────
    assetId: { type: 'uuid', reference: { table: 'acc_capital_assets', field: 'id', onDelete: 'SET NULL' } },
    serialNumber: { type: 'string', length: 100 },
    modelNumber: { type: 'string', length: 100 },

    // ─── Schedule ──────────────────────────────────────────────────
    requestedDate: { type: 'date' },
    scheduledStart: { type: 'datetime' },
    scheduledEnd: { type: 'datetime' },
    estimatedDurationMinutes: { type: 'integer' },
    slotPreference: { type: 'string', length: 60 },

    // ─── Assignment ────────────────────────────────────────────────
    primaryTechnicianId: { type: 'uuid', reference: { table: 'fsm_technicians', field: 'id', onDelete: 'SET NULL' } },
    additionalTechnicianIds: { type: 'jsonb' },
    crewSize: { type: 'integer', default: 1 },
    requiredSkillIds: { type: 'jsonb' },

    // ─── Lifecycle ─────────────────────────────────────────────────
    state: {
      type: 'enum', enumName: 'fsm_work_order_state_enum',
      enum: ['draft', 'pending_schedule', 'scheduled', 'dispatched', 'en_route', 'on_site', 'in_progress', 'awaiting_parts', 'awaiting_customer', 'completed', 'invoiced', 'cancelled'],
      required: true, default: 'draft',
    },
    actualStart: { type: 'datetime' },
    actualEnd: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },
    cancelReason: { type: 'string', length: 300 },
    rescheduleCount: { type: 'integer', default: 0 },

    // ─── Outcome ───────────────────────────────────────────────────
    workCompletedDescription: { type: 'text' },
    technicianNotes: { type: 'text' },
    customerSignatureRef: { type: 'string', length: 200 },
    customerSignedAt: { type: 'datetime' },
    customerSignedByName: { type: 'string', length: 200 },
    photosBeforeDocumentIds: { type: 'jsonb' },
    photosAfterDocumentIds: { type: 'jsonb' },

    // ─── Billing ───────────────────────────────────────────────────
    isBillable: { type: 'boolean', default: true },
    currencyCode: { type: 'string', length: 3 },
    laborAmount: { type: 'decimal', precision: 24, scale: 6 },
    partsAmount: { type: 'decimal', precision: 24, scale: 6 },
    travelAmount: { type: 'decimal', precision: 24, scale: 6 },
    taxAmount: { type: 'decimal', precision: 24, scale: 6 },
    totalAmount: { type: 'decimal', precision: 24, scale: 6 },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },

    // ─── Org dims ──────────────────────────────────────────────────
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'scheduledStart'] },
    { columns: ['primaryTechnicianId', 'state'] },
    { columns: ['customerContactId'] },
    { columns: ['scheduledStart', 'scheduledEnd'] },
    { columns: ['workKind', 'priority'] },
    { columns: ['salesOrderId'] },
    { columns: ['helpdeskTicketId'] },
    { columns: ['serviceContractId'] },
    { columns: ['assetId'] },
  ]
}
