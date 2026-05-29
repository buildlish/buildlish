import { BaseModel, Model } from '@buildlish/core'

/**
 * WebCodeComponent — a custom React component written in JSX/TSX.
 *
 * This is the "no limits" escape hatch (Framer-style code components). The
 * source is stored as text and compiled to JS by the publish pipeline. At
 * runtime the compiled module is loaded via the registry (server) or via a
 * sandboxed iframe (browser) — never `eval`'d in the host realm.
 *
 * Phase 2 ships the model and storage; runtime execution lands in Phase 2.5
 * along with the sandbox + transpilation pipeline.
 */
@Model({
  tableName: 'web_code_components',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebCodeComponent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100 },
    description: { type: 'text' },

    language: {
      type: 'enum',
      enumName: 'web_code_component_lang_enum',
      enum: ['tsx', 'jsx', 'ts', 'js'],
      default: 'tsx'
    },

    // Raw source code as authored
    sourceCode: { type: 'text', required: true },

    // Transpiled JS produced by the publish pipeline (sandboxed module body)
    compiledJs: { type: 'text' },

    // Cryptographic hash of `sourceCode` — invalidates the compiled cache on edit
    sourceHash: { type: 'string', length: 128 },

    // Typed prop schema — array of { name, type, default, description }
    propsSchema: { type: 'jsonb' },

    // List of npm packages this component imports. Allowlisted by the sandbox.
    imports: { type: 'jsonb' },

    // 'server' = runs as a React Server Component; 'client' = client component;
    // 'iframe' = isolated client component inside a sandboxed iframe.
    runtime: {
      type: 'enum',
      enumName: 'web_code_component_runtime_enum',
      enum: ['server', 'client', 'iframe'],
      default: 'client'
    },

    isSystem: { type: 'boolean', default: false },
    thumbnail: { type: 'string' },
    category: { type: 'string', length: 80 },

    projectId: {
      type: 'uuid',
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    status: {
      type: 'enum',
      enumName: 'web_code_component_status_enum',
      enum: ['draft', 'compiled', 'published', 'broken'],
      default: 'draft'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['projectId'] },
    { columns: ['runtime'] },
    { columns: ['status'] },
    { columns: ['projectId', 'code'], unique: true }
  ]
}
