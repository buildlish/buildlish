import { BaseModel, Model } from '@buildlish/core'

/**
 * FsmServiceVisit — one physical visit by a technician to a site. A
 * single work order can require multiple visits (e.g. assess first,
 * return with parts). Each visit captures arrival/departure timestamps,
 * checklists, photos, and the customer sign-off snapshot.
 */
@Model({ tableName: 'fsm_service_visits', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class FsmServiceVisit extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', length: 60 },
    workOrderId: { type: 'uuid', required: true, reference: { table: 'fsm_work_orders', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },
    visitKind: {
      type: 'enum', enumName: 'fsm_visit_kind_enum',
      enum: ['initial', 'return_visit', 'follow_up', 'inspection', 'warranty', 'no_show', 'remote'],
      default: 'initial',
    },
    technicianId: { type: 'uuid', reference: { table: 'fsm_technicians', field: 'id', onDelete: 'SET NULL' } },
    additionalTechnicianIds: { type: 'jsonb' },
    scheduledStart: { type: 'datetime' },
    scheduledEnd: { type: 'datetime' },
    enRouteAt: { type: 'datetime' },
    arrivedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    departedAt: { type: 'datetime' },
    arrivalLatitude: { type: 'decimal', precision: 10, scale: 7 },
    arrivalLongitude: { type: 'decimal', precision: 10, scale: 7 },
    state: {
      type: 'enum', enumName: 'fsm_visit_state_enum',
      enum: ['scheduled', 'en_route', 'on_site', 'completed', 'no_show', 'cancelled'],
      default: 'scheduled', required: true,
    },
    checklistResults: { type: 'jsonb' },
    photosBeforeDocumentIds: { type: 'jsonb' },
    photosAfterDocumentIds: { type: 'jsonb' },
    customerSignatureDocumentId: { type: 'string' },
    customerSignedByName: { type: 'string', length: 200 },
    customerSatisfactionRating: { type: 'integer' },
    customerComment: { type: 'text' },
    technicianNotes: { type: 'text' },
    travelDistanceKm: { type: 'decimal', precision: 9, scale: 2 },
    travelDurationMinutes: { type: 'integer' },
  }
  static indexes = [
    { columns: ['workOrderId', 'sequence'] },
    { columns: ['technicianId', 'scheduledStart'] },
    { columns: ['state', 'scheduledStart'] },
  ]
}
