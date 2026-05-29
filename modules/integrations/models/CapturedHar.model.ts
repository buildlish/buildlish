import { BaseModel, Model } from '@buildlish/core'

/**
 * CapturedHar — raw HAR (HTTP Archive) file uploaded by the user.
 *
 * The user records a browser session (DevTools Network → Save all as
 * HAR, or the future Buildlish Capture extension) and uploads it here.
 * The analyser later derives an Integration from it; the original is
 * preserved so we can re-analyse with smarter agents over time.
 *
 * Storage strategy: the raw JSON lives in the `raw` jsonb column. A
 * mid-size capture is 100-500 KB compressed by Postgres; large
 * captures (multi-MB) should eventually move to attachment storage
 * with a pointer here — TODO for v0.2 once we hit a real limit.
 */
@Model({
  tableName: 'captured_hars',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  ai: {
    description:
      'A raw browser session capture (HAR format) used as the source material for generating an Integration.',
    module: 'integrations',
    nameField: 'name',
    summaryFields: ['name', 'host', 'requestCount', 'createdAt'],
  },
})
export class CapturedHar extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Convenience denormalisations, computed at upload time so list views
    // and the analyser don't have to re-parse the whole HAR.
    host: { type: 'string', length: 200, help: 'Most-frequent host in the capture' },
    requestCount: { type: 'integer', default: 0 },
    capturedAt: { type: 'timestamptz', help: 'startedDateTime of the first entry' },
    durationMs: { type: 'integer' },

    // The HAR itself. v1.2 spec: an object with { log: { entries: [...] } }.
    // Storing JSONB lets PG index into specific fields if we ever need
    // server-side filtering by URL, status, etc.
    raw: { type: 'jsonb', required: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['host'] },
    { columns: ['capturedAt'] },
  ]
}
