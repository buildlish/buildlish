import { BaseModel, Model } from '@buildlish/core'

/**
 * IntegrationFlowStep — one HTTP request in an IntegrationFlow.
 *
 * Steps are ordered (`position`) and may declare dependencies on other
 * steps (`dependsOn`). At run time, the executor walks the dependency
 * graph and replays each step in topological order, threading values
 * extracted from previous responses into subsequent requests via
 * placeholder substitution.
 *
 * Placeholder syntax in `url` / `headers` / `body`:
 *   {{stepCode.path.to.value}}        // from a prior step's extracts
 *   {{input.varName}}                 // from runtime input
 *   {{auth.cookie.sessionId}}         // from the parent Flow's authBundle
 */
@Model({
  tableName: 'integration_flow_steps',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  ai: {
    description:
      'One HTTP request in an IntegrationFlow. Carries method, URL, headers, body, dependency edges, and JSONPath extractors that publish named values for downstream steps.',
    module: 'integrations',
    nameField: 'name',
    summaryFields: ['name', 'position', 'method', 'url'],
  },
})
export class IntegrationFlowStep extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    integrationFlowId: {
      type: 'uuid',
      required: true,
      reference: { table: 'integration_flows', field: 'id', onDelete: 'CASCADE' },
    },

    // Short stable code used in placeholder refs (e.g. `auth_login` →
    // {{auth_login.userId}}). Defaults to a generated slug at insert.
    code: { type: 'string', required: true, length: 80 },

    name: { type: 'string', length: 200 },
    // Renamed from `order` — Postgres reserves ORDER as a keyword and
    // the DDL builder emits unquoted identifiers. `position` is clearer
    // anyway (ordinal slot in the flow's step list).
    position: { type: 'integer', required: true, default: 0 },

    // ── Request ──
    method: {
      type: 'enum',
      enumName: 'integration_flow_step_method_enum',
      enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
      default: 'GET',
    },
    url: { type: 'text', required: true },
    headers: { type: 'jsonb' },
    queryParams: { type: 'jsonb' },
    body: { type: 'jsonb' },
    bodyType: {
      type: 'enum',
      enumName: 'integration_flow_step_body_type_enum',
      enum: ['none', 'json', 'form', 'multipart', 'text'],
      default: 'none',
    },

    // ── Dependency edges ──
    // Array of step IDs this step requires output from. The executor
    // refuses to run a step until every dependency has succeeded.
    dependsOn: { type: 'jsonb' },

    // ── Extracts ──
    // Map of { exposedName → JSONPath into the response body / header }.
    // After a successful run, the executor publishes these onto the run
    // context so downstream steps can interpolate them.
    //   e.g.  { userId: '$.data.user.id', csrf: 'headers.x-csrf-token' }
    extracts: { type: 'jsonb' },

    // ── Behaviour ──
    skipIf: { type: 'string', length: 200, help: 'Placeholder expression; when truthy, step is skipped' },
    retryPolicy: { type: 'jsonb', help: '{ maxAttempts, backoffMs, retryOn: [503, 504] }' },
    timeoutMs: { type: 'integer', default: 30000 },

    // Whether this step is considered the "target" of the flow. Set on
    // the parent Flow via `targetStepId`; mirrored here for quick
    // filtering in views.
    isTarget: { type: 'boolean', default: false },

    // ── Capture trace ──
    // The original HAR entry index this step was derived from. Lets the
    // viewer light up "step 3 came from request #47 in the capture" so
    // operators can debug drift against the source.
    sourceHarIndex: { type: 'integer' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['integrationFlowId'] },
    { columns: ['integrationFlowId', 'position'] },
    { columns: ['integrationFlowId', 'code'], unique: true },
  ]

  static relations = {
    flow: { type: 'belongsTo', model: 'IntegrationFlow', foreignKey: 'integrationFlowId' },
  }
}
