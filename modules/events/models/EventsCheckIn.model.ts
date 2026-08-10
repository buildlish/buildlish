import { BaseModel, Model } from '@buildlish/core'

/**
 * EventsCheckIn — scan log. One row per scan of a registration's QR
 * code (entry, per-session entry, lunch ticket, raffle, badge re-print).
 * Distinct from `registrations.checkedInAt` because attendees may scan
 * many times across the event.
 */
@Model({ tableName: 'events_check_ins', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class EventsCheckIn extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    eventId: { type: 'uuid', required: true, reference: { table: 'events_events', field: 'id', onDelete: 'CASCADE' } },
    registrationId: { type: 'uuid', required: true, reference: { table: 'events_registrations', field: 'id', onDelete: 'CASCADE' } },
    sessionId: { type: 'uuid', reference: { table: 'events_sessions', field: 'id', onDelete: 'SET NULL' } },
    scannedAt: { type: 'datetime', required: true, default: 'NOW()' },
    scanKind: {
      type: 'enum', enumName: 'events_check_in_scan_kind_enum',
      enum: ['main_entry', 'session_entry', 'meal_ticket', 'workshop_entry', 'badge_reprint', 'merch_pickup', 'raffle_entry', 'lottery_draw', 'main_exit', 'manual_admin'],
      default: 'main_entry',
    },
    scanLocation: { type: 'string', length: 200 },
    scannedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    scannerDeviceId: { type: 'string', length: 200 },
    isDuplicate: { type: 'boolean', default: false },
    accepted: { type: 'boolean', default: true },
    rejectionReason: { type: 'string', length: 300 },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['eventId', 'scannedAt'] },
    { columns: ['registrationId', 'scannedAt'] },
    { columns: ['sessionId', 'scannedAt'] },
  ]
}
