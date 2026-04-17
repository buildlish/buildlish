import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'queue_workers',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false
})
export class QueueWorker extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    queues: { type: 'json', default: '["default"]' },  // which queues this worker handles

    status: {
      type: 'enum',
      enumName: 'queue_worker_status_enum',
      enum: ['active', 'idle', 'stopped', 'dead'],
      default: 'idle'
    },

    // Stats
    lastHeartbeat: { type: 'datetime' },
    processedCount: { type: 'integer', default: 0 },
    failedCount: { type: 'integer', default: 0 },
    currentJobId: { type: 'uuid' },

    // Host info
    hostname: { type: 'string', length: 200 },
    pid: { type: 'integer' },
  }
}
