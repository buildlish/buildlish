import { Router, Request, Response } from 'express'
import { logger, ModelRegistry } from '@buildlish/core'
import { Pool } from 'pg'
import { CoPilotAnalyzer, type ArchitectureRecommendation } from '../services/CoPilotAnalyzer'
import { BuilderConversation } from '../models/BuilderConversation.model'
import { BuilderProject } from '../models/BuilderProject.model'

const router = Router()

// ─── Analyze Requirements ────────────────────────────────────────
// POST /api/builder/copilot/analyze
// Takes a natural language description and returns architecture recommendations.

router.post('/analyze', async (req: Request, res: Response) => {
  try {
    const { description } = req.body

    if (!description || typeof description !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'description is required and must be a string',
      })
    }

    if (description.trim().length < 10) {
      return res.status(400).json({
        success: false,
        error: 'description must be at least 10 characters long',
      })
    }

    const recommendation = CoPilotAnalyzer.analyzeRequirements(description)

    res.json({
      success: true,
      data: recommendation,
    })
  } catch (error: any) {
    logger.error('CoPilot analyze error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Scaffold from Recommendation ────────────────────────────────
// POST /api/builder/copilot/scaffold
// Takes an ArchitectureRecommendation and creates a BuilderProject + conversation
// with pre-filled context so the builder agent can continue from there.

router.post('/scaffold', async (req: Request, res: Response) => {
  try {
    const { recommendation, providerId } = req.body as {
      recommendation: ArchitectureRecommendation
      providerId?: string
    }

    if (!recommendation || !recommendation.moduleConfig) {
      return res.status(400).json({
        success: false,
        error: 'recommendation with moduleConfig is required',
      })
    }

    const { moduleConfig, suggestedModels, suggestedWorkflows, suggestedMenus, suggestedDependencies } = recommendation

    // Validate module code uniqueness
    const existingProject = await BuilderProject.findOne({ code: moduleConfig.code }) as any
    if (existingProject) {
      return res.status(409).json({
        success: false,
        error: `A project with code "${moduleConfig.code}" already exists (id: ${existingProject.id})`,
      })
    }

    // Build agent context from the recommendation so the conversation starts pre-populated
    const agentContext = {
      projectCode: moduleConfig.code,
      models: suggestedModels.map(m => ({
        className: m.className,
        tableName: m.tableName,
        fields: Object.fromEntries(
          m.fields.map(f => [
            f.name,
            {
              type: f.type,
              required: f.required,
              ...(f.reference ? { reference: { table: f.reference, field: 'id' } } : {}),
              ...(f.enum ? { enum: f.enum } : {}),
            },
          ])
        ),
      })),
      views: [],
      menus: suggestedMenus.map((menu, i) => ({
        name: menu.name,
        code: `${moduleConfig.code}_root`,
        sequence: (i + 1) * 10,
      })),
      actions: [],
      dataFiles: [],
      viewExtensions: [],
      modelExtensions: [],
      routes: [],
      crons: [],
      decisions: [
        `Co-Pilot recommended ${suggestedModels.length} models, ${suggestedWorkflows.length} workflows`,
        `Complexity: ${recommendation.complexity}`,
        `Category: ${moduleConfig.category}`,
      ],
      existingModules: [],
      existingModels: Array.from(ModelRegistry.getAllModels().keys()),
    }

    // Create the conversation
    const conversation = await BuilderConversation.create({
      title: moduleConfig.name,
      description: moduleConfig.description,
      status: 'active',
      providerId: providerId || null,
      agentContext,
      messageCount: 0,
      totalTokens: 0,
    }) as any

    // Create the project
    const project = await BuilderProject.create({
      name: moduleConfig.name,
      code: moduleConfig.code,
      description: moduleConfig.description,
      status: 'draft',
      targetType: 'new_module',
      conversationId: conversation.id,
      moduleConfig: {
        icon: moduleConfig.icon,
        color: moduleConfig.color,
        category: moduleConfig.category,
        dependencies: suggestedDependencies,
      },
      manifest: {
        name: moduleConfig.name,
        code: moduleConfig.code,
        version: '1.0.0',
        description: moduleConfig.description,
        category: moduleConfig.category,
        dependencies: suggestedDependencies,
        app: {
          icon: moduleConfig.icon,
          color: moduleConfig.color,
        },
      },
      summary: {
        models: suggestedModels.map(m => m.className),
        workflows: suggestedWorkflows.length,
        menus: suggestedMenus.length,
        estimatedArtifacts: recommendation.estimatedArtifacts,
      },
    }) as any

    // Link conversation to project
    await BuilderConversation.update(conversation.id, { projectId: project.id })

    // Build a summary message describing what Co-Pilot pre-configured
    const summaryParts: string[] = [
      `## Co-Pilot Analysis Complete\n`,
      `**Module:** ${moduleConfig.name} (\`${moduleConfig.code}\`)`,
      `**Category:** ${moduleConfig.category}`,
      `**Complexity:** ${recommendation.complexity}`,
      `**Estimated Artifacts:** ~${recommendation.estimatedArtifacts} files\n`,
      `### Suggested Models (${suggestedModels.length}):`,
    ]
    for (const model of suggestedModels) {
      summaryParts.push(`- **${model.className}** (\`${model.tableName}\`) — ${model.description} (${model.fields.length} fields)`)
    }
    if (suggestedWorkflows.length > 0) {
      summaryParts.push(`\n### Suggested Workflows (${suggestedWorkflows.length}):`)
      for (const wf of suggestedWorkflows) {
        const stateNames = Object.values(wf.states).map(s => s.label).join(' → ')
        summaryParts.push(`- **${wf.model}**.${wf.field}: ${stateNames}`)
      }
    }
    summaryParts.push(`\n### Dependencies:`)
    summaryParts.push(suggestedDependencies.join(', '))
    summaryParts.push(`\n---\nThe project and conversation have been pre-configured. You can now chat with the builder agent to refine and generate the code.`)

    res.json({
      success: true,
      data: {
        project: {
          id: project.id,
          name: project.name,
          code: project.code,
          status: project.status,
        },
        conversation: {
          id: conversation.id,
          title: conversation.title,
        },
        summary: summaryParts.join('\n'),
        recommendation,
      },
    })
  } catch (error: any) {
    logger.error('CoPilot scaffold error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Reverse Engineer from PostgreSQL ────────────────────────────
// POST /api/builder/copilot/reverse-engineer
// Accepts a PostgreSQL connection string, extracts schema info, and returns
// model definitions. This is the "Software Modernization" feature.

router.post('/reverse-engineer', async (req: Request, res: Response) => {
  try {
    const { connectionString, schema: targetSchema, tableFilter } = req.body as {
      connectionString: string
      schema?: string
      tableFilter?: string[]
    }

    if (!connectionString || typeof connectionString !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'connectionString is required',
      })
    }

    const dbSchema = targetSchema || 'public'

    // Connect to the external database
    const pool = new Pool({
      connectionString,
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    })

    let client
    try {
      client = await pool.connect()
    } catch (connError: any) {
      await pool.end()
      return res.status(400).json({
        success: false,
        error: `Failed to connect to database: ${connError.message}`,
      })
    }

    try {
      // 1. Fetch all columns from information_schema
      const columnsQuery = `
        SELECT
          table_name,
          column_name,
          data_type,
          is_nullable,
          column_default,
          character_maximum_length,
          numeric_precision,
          numeric_scale,
          udt_name
        FROM information_schema.columns
        WHERE table_schema = $1
        ORDER BY table_name, ordinal_position
      `
      const columnsResult = await client.query(columnsQuery, [dbSchema])

      // 2. Fetch all foreign keys
      const fkQuery = `
        SELECT
          tc.table_name,
          kcu.column_name,
          ccu.table_name AS foreign_table_name,
          ccu.column_name AS foreign_column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage ccu
          ON ccu.constraint_name = tc.constraint_name
          AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND tc.table_schema = $1
      `
      const fkResult = await client.query(fkQuery, [dbSchema])

      // 3. Fetch primary keys
      const pkQuery = `
        SELECT
          tc.table_name,
          kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_schema = $1
      `
      const pkResult = await client.query(pkQuery, [dbSchema])

      // 4. Fetch unique constraints
      const uniqueQuery = `
        SELECT
          tc.table_name,
          kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'UNIQUE'
          AND tc.table_schema = $1
      `
      const uniqueResult = await client.query(uniqueQuery, [dbSchema])

      // 5. Fetch enum types (user-defined enums in PostgreSQL)
      const enumQuery = `
        SELECT
          t.typname AS enum_name,
          e.enumlabel AS enum_value,
          e.enumsortorder
        FROM pg_type t
        JOIN pg_enum e ON t.oid = e.enumtypid
        JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = $1
        ORDER BY t.typname, e.enumsortorder
      `
      const enumResult = await client.query(enumQuery, [dbSchema])

      // Build lookup maps
      const foreignKeys = new Map<string, { foreignTable: string; foreignColumn: string }>()
      for (const row of fkResult.rows) {
        foreignKeys.set(
          `${row.table_name}.${row.column_name}`,
          { foreignTable: row.foreign_table_name, foreignColumn: row.foreign_column_name }
        )
      }

      const primaryKeys = new Set<string>()
      for (const row of pkResult.rows) {
        primaryKeys.add(`${row.table_name}.${row.column_name}`)
      }

      const uniqueColumns = new Set<string>()
      for (const row of uniqueResult.rows) {
        uniqueColumns.add(`${row.table_name}.${row.column_name}`)
      }

      const enumTypes = new Map<string, string[]>()
      for (const row of enumResult.rows) {
        if (!enumTypes.has(row.enum_name)) {
          enumTypes.set(row.enum_name, [])
        }
        enumTypes.get(row.enum_name)!.push(row.enum_value)
      }

      // 6. Group columns by table
      const tableColumns = new Map<string, typeof columnsResult.rows>()
      for (const row of columnsResult.rows) {
        if (!tableColumns.has(row.table_name)) {
          tableColumns.set(row.table_name, [])
        }
        tableColumns.get(row.table_name)!.push(row)
      }

      // Apply table filter if provided
      const tables = tableFilter
        ? Array.from(tableColumns.keys()).filter(t => tableFilter.includes(t))
        : Array.from(tableColumns.keys())

      // 7. Convert to Buildlish model definitions
      const models: Array<{
        tableName: string
        className: string
        fields: Array<{
          name: string
          type: string
          required: boolean
          primary: boolean
          unique: boolean
          default?: string
          reference?: { table: string; field: string }
          enum?: string[]
          length?: number
        }>
        foreignKeys: Array<{ column: string; foreignTable: string; foreignColumn: string }>
        suggestedRelations: Array<{ type: string; model: string; foreignKey: string }>
      }> = []

      for (const tableName of tables) {
        const columns = tableColumns.get(tableName)!
        const className = tableToPascalCase(tableName)

        const fields: typeof models[0]['fields'] = []
        const tableForeignKeys: typeof models[0]['foreignKeys'] = []
        const suggestedRelations: typeof models[0]['suggestedRelations'] = []

        for (const col of columns) {
          const key = `${tableName}.${col.column_name}`
          const isPrimary = primaryKeys.has(key)
          const isUnique = uniqueColumns.has(key)
          const fk = foreignKeys.get(key)
          const isRequired = col.is_nullable === 'NO' && !col.column_default && !isPrimary

          // Map PostgreSQL data types to Buildlish field types
          const buildlishType = mapPgType(col.data_type, col.udt_name, enumTypes)

          const field: typeof fields[0] = {
            name: snakeToCamel(col.column_name),
            type: buildlishType.type,
            required: isRequired,
            primary: isPrimary,
            unique: isUnique,
          }

          if (col.column_default && col.column_default !== 'NULL') {
            field.default = col.column_default
          }

          if (col.character_maximum_length) {
            field.length = col.character_maximum_length
          }

          if (buildlishType.enum) {
            field.enum = buildlishType.enum
          }

          if (fk) {
            field.reference = { table: fk.foreignTable, field: fk.foreignColumn }
            field.type = 'uuid'
            tableForeignKeys.push({
              column: col.column_name,
              foreignTable: fk.foreignTable,
              foreignColumn: fk.foreignColumn,
            })
            suggestedRelations.push({
              type: 'belongsTo',
              model: tableToPascalCase(fk.foreignTable),
              foreignKey: snakeToCamel(col.column_name),
            })
          }

          fields.push(field)
        }

        // Detect hasMany relations (other tables referencing this table)
        for (const fkRow of fkResult.rows) {
          if (fkRow.foreign_table_name === tableName && fkRow.table_name !== tableName) {
            suggestedRelations.push({
              type: 'hasMany',
              model: tableToPascalCase(fkRow.table_name),
              foreignKey: snakeToCamel(fkRow.column_name),
            })
          }
        }

        models.push({
          tableName,
          className,
          fields,
          foreignKeys: tableForeignKeys,
          suggestedRelations,
        })
      }

      // Build statistics
      const stats = {
        schema: dbSchema,
        tableCount: tables.length,
        totalColumns: columnsResult.rows.filter(r => tables.includes(r.table_name)).length,
        foreignKeyCount: fkResult.rows.filter(r => tables.includes(r.table_name)).length,
        enumTypeCount: enumTypes.size,
      }

      res.json({
        success: true,
        data: {
          models,
          stats,
          enumTypes: Object.fromEntries(enumTypes),
        },
      })
    } finally {
      client.release()
      await pool.end()
    }
  } catch (error: any) {
    logger.error('CoPilot reverse-engineer error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Utility Functions ───────────────────────────────────────────

/**
 * Convert a snake_case table name to PascalCase class name.
 * e.g., "order_lines" -> "OrderLine", "user_roles" -> "UserRole"
 */
function tableToPascalCase(tableName: string): string {
  // Remove common plural suffixes for the class name
  let name = tableName
  if (name.endsWith('ies')) {
    name = name.slice(0, -3) + 'y'
  } else if (name.endsWith('ses')) {
    name = name.slice(0, -2)
  } else if (name.endsWith('s') && !name.endsWith('ss') && !name.endsWith('us')) {
    name = name.slice(0, -1)
  }

  return name
    .split(/[-_]/)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join('')
}

/**
 * Convert a snake_case column name to camelCase field name.
 * e.g., "created_at" -> "createdAt"
 */
function snakeToCamel(name: string): string {
  return name.replace(/_([a-z])/g, (_, char) => char.toUpperCase())
}

/**
 * Map PostgreSQL data types to Buildlish field types.
 */
function mapPgType(
  dataType: string,
  udtName: string,
  enumTypes: Map<string, string[]>
): { type: string; enum?: string[] } {
  // Check if it's a user-defined enum
  if (dataType === 'USER-DEFINED' && enumTypes.has(udtName)) {
    return { type: 'enum', enum: enumTypes.get(udtName)! }
  }

  const typeMap: Record<string, string> = {
    // String types
    'character varying': 'string',
    'varchar': 'string',
    'character': 'string',
    'char': 'string',
    'text': 'text',
    'name': 'string',

    // Numeric types
    'integer': 'integer',
    'int': 'integer',
    'int4': 'integer',
    'smallint': 'integer',
    'int2': 'integer',
    'bigint': 'integer',
    'int8': 'integer',
    'serial': 'integer',
    'bigserial': 'integer',
    'numeric': 'decimal',
    'decimal': 'decimal',
    'real': 'float',
    'float4': 'float',
    'double precision': 'float',
    'float8': 'float',
    'money': 'money',

    // Boolean
    'boolean': 'boolean',
    'bool': 'boolean',

    // Date/time
    'date': 'date',
    'time without time zone': 'time',
    'time with time zone': 'time',
    'timestamp without time zone': 'timestamptz',
    'timestamp with time zone': 'timestamptz',
    'interval': 'string',

    // UUID
    'uuid': 'uuid',

    // JSON
    'json': 'json',
    'jsonb': 'jsonb',

    // Binary
    'bytea': 'file',

    // Array (stored as jsonb in Buildlish)
    'ARRAY': 'jsonb',
  }

  // Try exact match first
  const mapped = typeMap[dataType.toLowerCase()] || typeMap[udtName]
  if (mapped) return { type: mapped }

  // Array types (e.g., _varchar, _int4)
  if (udtName.startsWith('_')) {
    return { type: 'jsonb' }
  }

  // Default fallback
  return { type: 'string' }
}

export { router as copilotRoutes }
