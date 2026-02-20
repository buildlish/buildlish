import { Request } from 'express'
import ExcelJS from 'exceljs'
import Papa from 'papaparse'
import { BaseModel } from '../../model/BaseModel'
import { ModelRegistry } from '../../model/registry'
import { ApiValidationError } from '../../security/errors'

interface FieldMapping {
  sourceColumn: string
  targetField: string
  type?: string
  relation?: string
}

interface ImportError {
  row: number
  field: string
  message: string
}

const IMPORT_EXCLUDE_FIELDS = [
  'id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy',
  'created_at', 'updated_at', 'deleted_at', 'created_by', 'updated_by',
  'tenantId', 'tenant_id', 'metadata',
]

/**
 * Preview an uploaded file and auto-detect column mappings.
 * POST /api/v1/:model/import/preview
 * Expects multipart/form-data with a 'file' field (.xlsx or .csv)
 */
export async function handleImportPreview(modelClass: typeof BaseModel, req: Request) {
  const file = (req as any).file as Express.Multer.File | undefined
  if (!file) {
    throw new ApiValidationError('No file uploaded. Send a file in the "file" field.')
  }

  const ext = getFileExtension(file.originalname)
  if (!['xlsx', 'csv'].includes(ext)) {
    throw new ApiValidationError('Only .xlsx and .csv files are supported')
  }

  const { headers, rows } = ext === 'xlsx'
    ? await parseExcel(file.buffer)
    : parseCsv(file.buffer)

  if (headers.length === 0) {
    throw new ApiValidationError('File has no columns')
  }

  const schema = modelClass.schema || {}
  const autoMappings = detectMappings(headers, schema)

  return {
    success: true,
    data: {
      headers,
      sampleRows: rows.slice(0, 5),
      totalRows: rows.length,
      autoMappings,
      modelFields: Object.entries(schema)
        .filter(([key, def]: [string, any]) => !IMPORT_EXCLUDE_FIELDS.includes(key) && def.type !== 'password')
        .map(([key, def]: [string, any]) => ({
          field: key,
          type: def.type,
          required: !!def.required,
          relation: def.relation || def.reference?.table || undefined,
        })),
    },
  }
}

/**
 * Execute the import with confirmed mappings.
 * POST /api/v1/:model/import/execute
 * Expects multipart/form-data with 'file' + 'mappings' (JSON string) fields
 */
export async function handleImportExecute(modelClass: typeof BaseModel, req: Request) {
  const file = (req as any).file as Express.Multer.File | undefined
  if (!file) {
    throw new ApiValidationError('No file uploaded')
  }

  const mappingsRaw = req.body?.mappings
  if (!mappingsRaw) {
    throw new ApiValidationError('mappings field is required (JSON string)')
  }

  let mappings: FieldMapping[]
  try {
    mappings = typeof mappingsRaw === 'string' ? JSON.parse(mappingsRaw) : mappingsRaw
  } catch {
    throw new ApiValidationError('mappings must be valid JSON')
  }

  if (!Array.isArray(mappings) || mappings.length === 0) {
    throw new ApiValidationError('At least one column mapping is required')
  }

  const ext = getFileExtension(file.originalname)
  const { headers, rows } = ext === 'xlsx'
    ? await parseExcel(file.buffer)
    : parseCsv(file.buffer)

  const schema = modelClass.schema || {}
  const errors: ImportError[] = []
  const validRecords: Record<string, any>[] = []

  // Pre-resolve many2one lookup caches
  const relationCaches = new Map<string, Map<string, string>>()

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const row = rows[rowIdx]!
    const record: Record<string, any> = {}
    let hasError = false

    for (const mapping of mappings) {
      const colIdx = headers.indexOf(mapping.sourceColumn)
      if (colIdx === -1) continue

      const rawValue = row[colIdx]
      const fieldDef = schema[mapping.targetField] as any

      if (!fieldDef) {
        errors.push({ row: rowIdx + 2, field: mapping.targetField, message: `Unknown field: ${mapping.targetField}` })
        hasError = true
        continue
      }

      // Skip empty values for non-required fields
      if (rawValue === null || rawValue === undefined || rawValue === '') {
        if (fieldDef.required) {
          errors.push({ row: rowIdx + 2, field: mapping.targetField, message: 'Required field is empty' })
          hasError = true
        }
        continue
      }

      // Many2one / FK resolution
      const relationTable = fieldDef.relation || fieldDef.reference?.table
      if (relationTable) {
        const resolved = await resolveRelation(relationTable, String(rawValue), relationCaches)
        if (resolved) {
          record[mapping.targetField] = resolved
        } else {
          errors.push({ row: rowIdx + 2, field: mapping.targetField, message: `Could not find "${rawValue}" in ${relationTable}` })
          hasError = true
        }
        continue
      }

      // Type coercion
      const coerced = coerceValue(rawValue, fieldDef.type)
      if (coerced.error) {
        errors.push({ row: rowIdx + 2, field: mapping.targetField, message: coerced.error })
        hasError = true
      } else {
        record[mapping.targetField] = coerced.value
      }
    }

    if (!hasError && Object.keys(record).length > 0) {
      validRecords.push(record)
    }
  }

  // Batch create records
  let imported = 0
  for (let i = 0; i < validRecords.length; i++) {
    try {
      await modelClass.create(validRecords[i]!)
      imported++
    } catch (err: any) {
      errors.push({ row: i + 2, field: '_record', message: err.message || 'Failed to create record' })
    }
  }

  return {
    success: true,
    data: {
      imported,
      total: rows.length,
      skipped: rows.length - validRecords.length,
      errors,
    },
  }
}

// --- Helpers ---

function getFileExtension(filename: string): string {
  return (filename.split('.').pop() || '').toLowerCase()
}

async function parseExcel(buffer: Buffer): Promise<{ headers: string[]; rows: any[][] }> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer as any)
  const sheet = workbook.worksheets[0]
  if (!sheet || sheet.rowCount === 0) {
    return { headers: [], rows: [] }
  }

  const headers: string[] = []
  const headerRow = sheet.getRow(1)
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber - 1] = String(cell.value || `Column ${colNumber}`)
  })

  const rows: any[][] = []
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r)
    const values: any[] = []
    let hasValue = false
    for (let c = 0; c < headers.length; c++) {
      const cell = row.getCell(c + 1)
      const val = cell.value
      if (val !== null && val !== undefined && val !== '') hasValue = true
      values.push(val)
    }
    if (hasValue) rows.push(values)
  }

  return { headers, rows }
}

function parseCsv(buffer: Buffer): { headers: string[]; rows: any[][] } {
  const text = buffer.toString('utf-8')
  const result = Papa.parse(text, { header: false, skipEmptyLines: true })
  const data = result.data as any[][]

  if (data.length === 0) return { headers: [], rows: [] }

  const headers = data[0]!.map((h: any, i: number) => String(h || `Column ${i + 1}`))
  const rows = data.slice(1)

  return { headers, rows }
}

function detectMappings(
  headers: string[],
  schema: Record<string, any>
): Record<string, { field: string; type: string; relation?: string }> {
  const result: Record<string, { field: string; type: string; relation?: string }> = {}
  const schemaKeys = Object.keys(schema).filter(
    k => !IMPORT_EXCLUDE_FIELDS.includes(k) && (schema[k] as any).type !== 'password'
  )

  for (const header of headers) {
    const normalized = header.toLowerCase().replace(/[\s_-]+/g, '')

    // Exact match
    let match = schemaKeys.find(k => k.toLowerCase() === normalized)

    // Fuzzy: strip common suffixes (id, _id)
    if (!match) {
      match = schemaKeys.find(k => {
        const kNorm = k.toLowerCase().replace(/[\s_-]+/g, '')
        return kNorm === normalized || kNorm === normalized + 'id' || kNorm + 'id' === normalized
      })
    }

    // Label-based match: compare header to field name without "Id" suffix
    if (!match) {
      match = schemaKeys.find(k => {
        const label = k.replace(/Id$/, '').toLowerCase()
        return label === normalized
      })
    }

    if (match) {
      const def = schema[match] as any
      result[header] = {
        field: match,
        type: def.type,
        relation: def.relation || def.reference?.table || undefined,
      }
    }
  }

  return result
}

async function resolveRelation(
  tableName: string,
  lookupValue: string,
  caches: Map<string, Map<string, string>>
): Promise<string | null> {
  // Check cache first
  let cache = caches.get(tableName)
  if (cache) {
    const cached = cache.get(lookupValue.toLowerCase())
    if (cached) return cached
  }

  // Try to find by name or code
  const relModel = ModelRegistry.get(tableName)
  if (!relModel) return null

  const relSchema = relModel.schema || {}
  const lookupFields = ['name', 'code', 'email'].filter(f => f in relSchema)

  for (const field of lookupFields) {
    try {
      const results = await relModel.findAll({
        where: { [field]: lookupValue },
        select: ['id'],
        limit: 1,
      })
      if (results.length > 0) {
        const id = (results[0] as any).id as string
        // Cache it
        if (!cache) {
          cache = new Map()
          caches.set(tableName, cache)
        }
        cache.set(lookupValue.toLowerCase(), id)
        return id
      }
    } catch {
      // Field might not support direct comparison, skip
    }
  }

  // Try UUID directly
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (uuidRegex.test(lookupValue)) {
    try {
      const record = await relModel.findById(lookupValue)
      if (record) return lookupValue
    } catch {
      // ignore
    }
  }

  return null
}

function coerceValue(value: any, type: string): { value?: any; error?: string } {
  try {
    switch (type) {
      case 'integer':
      case 'int': {
        const n = Number(value)
        if (isNaN(n)) return { error: `Cannot convert "${value}" to integer` }
        return { value: Math.round(n) }
      }
      case 'decimal':
      case 'float':
      case 'number':
      case 'money': {
        const n = Number(value)
        if (isNaN(n)) return { error: `Cannot convert "${value}" to number` }
        return { value: n }
      }
      case 'boolean': {
        if (typeof value === 'boolean') return { value }
        const str = String(value).toLowerCase().trim()
        if (['true', '1', 'yes', 'y'].includes(str)) return { value: true }
        if (['false', '0', 'no', 'n', ''].includes(str)) return { value: false }
        return { error: `Cannot convert "${value}" to boolean` }
      }
      case 'date':
      case 'datetime':
      case 'timestamptz': {
        const d = new Date(value)
        if (isNaN(d.getTime())) return { error: `Cannot convert "${value}" to date` }
        return { value: d.toISOString() }
      }
      case 'json':
      case 'jsonb': {
        if (typeof value === 'string') {
          try {
            return { value: JSON.parse(value) }
          } catch {
            return { error: `Cannot parse "${value}" as JSON` }
          }
        }
        return { value }
      }
      default:
        return { value: String(value) }
    }
  } catch {
    return { error: `Failed to convert value for type ${type}` }
  }
}
