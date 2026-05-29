import { BaseModel, Model } from '@buildlish/core'

/**
 * Export Job — async job that materialises a dataset or full dashboard
 * to an external format. Built-in targets:
 *
 *   xlsx           — Excel workbook (one sheet per tile)
 *   csv            — CSV per dataset
 *   pdf            — rendered dashboard snapshot
 *   powerbi_push   — PUSH dataset rows into a Power BI streaming dataset
 *   powerbi_file   — .pbids connection file
 *   odata          — OData v4 feed URL for Excel "Get Data → From OData"
 *   json_rpc       — endpoint snapshot for programmatic consumers
 *
 * Schedule recurring exports (every Monday 9am, into S3 / email).
 */
@Model({
  tableName: 'rep_export_jobs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExportJob extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },

    // Source — exactly one populated
    dashboardId: { type: 'uuid', reference: { table: 'rep_dashboards', field: 'id', onDelete: 'CASCADE' } },
    datasetId: { type: 'uuid', reference: { table: 'rep_datasets', field: 'id', onDelete: 'CASCADE' } },
    tileId: { type: 'uuid', reference: { table: 'rep_tiles', field: 'id', onDelete: 'CASCADE' } },

    format: {
      type: 'enum',
      enumName: 'rep_export_format_enum',
      enum: ['xlsx', 'csv', 'json', 'pdf', 'powerbi_push', 'powerbi_file', 'odata', 'json_rpc'],
      required: true,
    },

    // Bound filter values (snapshot of dashboard filters at run time)
    filterValues: { type: 'jsonb' },

    // Scheduling
    scheduleCron: { type: 'string', length: 100 },           // null = on-demand only
    nextRunAt: { type: 'datetime' },
    lastRunAt: { type: 'datetime' },

    // Delivery
    deliveryMode: {
      type: 'enum',
      enumName: 'rep_delivery_mode_enum',
      enum: ['download', 'email', 's3', 'webhook', 'powerbi_dataset', 'sftp'],
      default: 'download',
    },
    deliveryConfig: { type: 'jsonb' },                       // {to, bucket, path, webhookUrl, datasetId}

    // Run state
    lastStatus: {
      type: 'enum',
      enumName: 'rep_export_status_enum',
      enum: ['queued', 'running', 'success', 'failed', 'cancelled'],
      default: 'queued',
    },
    lastError: { type: 'text' },
    lastFileUrl: { type: 'string', length: 500 },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['dashboardId'] },
    { columns: ['datasetId'] },
    { columns: ['nextRunAt'] },
    { columns: ['lastStatus'] },
  ]
}
