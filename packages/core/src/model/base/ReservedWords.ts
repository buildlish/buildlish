/**
 * PostgreSQL reserved words that cannot be used as unquoted identifiers.
 *
 * Source: https://www.postgresql.org/docs/current/sql-keywords-appendix.html
 * Filtered to "reserved" and "reserved (can be function or type)" — these are
 * the ones that break unquoted DDL/DML. Non-reserved keywords are safe.
 *
 * The DDL builder emits identifiers unquoted, so any column whose name appears
 * here will produce a syntax error at table-creation time. We surface this at
 * model-registration so the failure is loud and points at the model file.
 */
const PG_RESERVED_WORDS = new Set([
  'all', 'analyse', 'analyze', 'and', 'any', 'array', 'as', 'asc', 'asymmetric',
  'authorization', 'between', 'binary', 'both', 'case', 'cast', 'check', 'collate',
  'collation', 'column', 'concurrently', 'constraint', 'create', 'cross',
  'current_catalog', 'current_date', 'current_role', 'current_schema', 'current_time',
  'current_timestamp', 'current_user', 'default', 'deferrable', 'desc', 'distinct',
  'do', 'else', 'end', 'except', 'false', 'fetch', 'for', 'foreign', 'freeze',
  'from', 'full', 'grant', 'group', 'having', 'ilike', 'in', 'initially', 'inner',
  'intersect', 'into', 'is', 'isnull', 'join', 'lateral', 'leading', 'left', 'like',
  'limit', 'localtime', 'localtimestamp', 'natural', 'not', 'notnull', 'null',
  'offset', 'on', 'only', 'or', 'order', 'outer', 'overlaps', 'placing', 'primary',
  'references', 'returning', 'right', 'select', 'session_user', 'similar', 'some',
  'symmetric', 'table', 'tablesample', 'then', 'to', 'trailing', 'true', 'union',
  'unique', 'user', 'using', 'variadic', 'verbose', 'when', 'where', 'window', 'with',
])

export function isPgReservedWord(name: string): boolean {
  return PG_RESERVED_WORDS.has(name.toLowerCase())
}

// Field "types" that declare an association rather than a real column.
// These never emit a column in CREATE TABLE, so reserved-word names on them
// are harmless and must not trip the validator.
const RELATION_FIELD_TYPES = new Set([
  'belongsTo', 'hasMany', 'hasOne',
  'many2one', 'one2many', 'many2many',
])

/**
 * Throws if any column name in `schema` is a PostgreSQL reserved word.
 * Called from BaseModel.register so the model file is identified clearly
 * before any DDL runs. Skips virtual fields and association declarations
 * (belongsTo / hasMany / etc.) — those don't produce columns.
 */
export function assertNoReservedColumnNames(tableName: string, schema: Record<string, any>): void {
  const offenders: string[] = []
  for (const [fieldName, def] of Object.entries(schema)) {
    if (def?.virtual) continue
    if (def?.type && RELATION_FIELD_TYPES.has(def.type)) continue
    if (isPgReservedWord(fieldName)) offenders.push(fieldName)
  }
  if (offenders.length === 0) return

  const list = offenders.map(f => `"${f}"`).join(', ')
  throw new Error(
    `Model "${tableName}" uses PostgreSQL reserved word(s) as column name(s): ${list}. ` +
    `Rename the field(s) in the model schema — the DDL builder emits unquoted identifiers, ` +
    `so unquoted reserved words break CREATE TABLE and every subsequent query.`,
  )
}
