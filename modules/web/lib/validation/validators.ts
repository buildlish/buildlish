/**
 * Field-level validation — pure functions, no React, no I/O.
 *
 * The same validator runs anywhere a field is rendered (FormView, the
 * Wizard runtime's auto-form steps, MyAccountDialog) and is the single
 * source of truth for client-side rules. Server-side errors (returned
 * by ApiValidationError) are merged on top by the FormValidationContext
 * so the user sees both in the same place.
 *
 * Each validator returns either `null` (valid) or a human-readable
 * error string. We keep validators small and chainable so a field with
 * three constraints surfaces all three messages, not just the first.
 */

export interface FieldDef {
  type?: string
  required?: boolean
  length?: number
  /** Numeric min — schemas commonly add it via view fields even though
   *  not in the canonical FieldDefinition type. */
  min?: number
  max?: number
  /** Regex source — `string` so it serialises cleanly through JSON view
   *  definitions; we compile to RegExp at validation time. */
  pattern?: string
  /** Friendly label override for error messages ("Email" instead of "email"). */
  string?: string
  /** Selection / enum membership — array of [value, label] tuples OR plain values. */
  selection?: Array<[string, string] | string>
  enum?: string[]
  /** Optional custom validator. Runs LAST; receives the whole form so
   *  cross-field checks can read other values. */
  validate?: (value: any, formData?: Record<string, any>) => string | null | undefined
  [key: string]: any
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const URL_RE = /^https?:\/\/[^\s]+$/i
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PHONE_RE = /^\+?[\d\s().-]{6,}$/

function isBlank(value: any): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim().length === 0
  if (Array.isArray(value)) return value.length === 0
  // Relation pickers can hold { id, name } objects; treat missing id as blank.
  if (typeof value === 'object' && 'id' in value) return !(value as any).id
  return false
}

function fieldLabel(name: string, def: FieldDef): string {
  return def.string || name
}

/** Pull plain values out of a selection definition that may use `[value,label]` tuples. */
function selectionValues(def: FieldDef): string[] | null {
  if (def.enum && def.enum.length) return def.enum
  if (!def.selection || !def.selection.length) return null
  return def.selection.map((s) => (Array.isArray(s) ? s[0] : s))
}

/**
 * Validate a single field. Returns `[]` when valid, otherwise a list of
 * human-readable error messages. The order is stable so the FieldError
 * UI renders consistently across renders.
 */
export function validateField(
  name: string,
  value: any,
  def: FieldDef,
  formData: Record<string, any> = {},
): string[] {
  const errors: string[] = []
  const label = fieldLabel(name, def)

  // ── Required ────────────────────────────────────────────────────
  if (def.required && isBlank(value)) {
    errors.push(`${label} is required.`)
    // Bail early — type/format checks against blank values just add noise.
    return errors
  }

  // Allow optional blanks past this point.
  if (isBlank(value)) return errors

  // ── Type-specific format ────────────────────────────────────────
  switch (def.type) {
    case 'email':
      if (typeof value === 'string' && !EMAIL_RE.test(value)) {
        errors.push(`${label} must be a valid email address.`)
      }
      break
    case 'url':
      if (typeof value === 'string' && !URL_RE.test(value)) {
        errors.push(`${label} must be a valid URL (http or https).`)
      }
      break
    case 'phone':
      if (typeof value === 'string' && !PHONE_RE.test(value)) {
        errors.push(`${label} must be a valid phone number.`)
      }
      break
    case 'uuid':
      if (typeof value === 'string' && !UUID_RE.test(value)) {
        errors.push(`${label} must be a valid UUID.`)
      }
      break
    case 'integer':
    case 'smallint':
    case 'bigint':
    case 'serial':
    case 'bigserial':
    case 'number': {
      const n = Number(value)
      if (!Number.isFinite(n) || !Number.isInteger(n)) {
        errors.push(`${label} must be a whole number.`)
      }
      break
    }
    case 'decimal':
    case 'numeric':
    case 'real':
    case 'float':
    case 'double':
    case 'money': {
      const n = Number(value)
      if (!Number.isFinite(n)) {
        errors.push(`${label} must be a number.`)
      }
      break
    }
    case 'json':
    case 'jsonb':
      if (typeof value === 'string') {
        try { JSON.parse(value) } catch { errors.push(`${label} must be valid JSON.`) }
      }
      break
    case 'date':
    case 'datetime':
    case 'timestamp':
    case 'timestamptz':
      if (value && Number.isNaN(new Date(value).getTime())) {
        errors.push(`${label} must be a valid date.`)
      }
      break
  }

  // ── Length (strings) ───────────────────────────────────────────
  if (def.length && typeof value === 'string' && value.length > def.length) {
    errors.push(`${label} must be ${def.length} characters or fewer.`)
  }

  // ── Min / max (numbers) ────────────────────────────────────────
  if (def.min !== undefined || def.max !== undefined) {
    const n = Number(value)
    if (Number.isFinite(n)) {
      if (def.min !== undefined && n < def.min) {
        errors.push(`${label} must be at least ${def.min}.`)
      }
      if (def.max !== undefined && n > def.max) {
        errors.push(`${label} must be at most ${def.max}.`)
      }
    }
  }

  // ── Regex pattern ──────────────────────────────────────────────
  if (def.pattern && typeof value === 'string') {
    try {
      const re = new RegExp(def.pattern)
      if (!re.test(value)) errors.push(`${label} doesn't match the required pattern.`)
    } catch {
      // Bad regex on the schema → skip, don't surface to the user.
    }
  }

  // ── Enum / selection membership ────────────────────────────────
  const allowed = selectionValues(def)
  if (allowed && value != null && !allowed.includes(String(value))) {
    errors.push(`${label} must be one of: ${allowed.join(', ')}.`)
  }

  // ── Custom validator (runs last so it can react to formatted value) ─
  if (typeof def.validate === 'function') {
    try {
      const custom = def.validate(value, formData)
      if (custom) errors.push(custom)
    } catch (e: any) {
      errors.push(e?.message || `${label} failed custom validation.`)
    }
  }

  return errors
}

/**
 * Validate every field in a schema. Returns `{}` when all valid;
 * otherwise a map keyed by field name with one entry per failed field.
 * Empty `string[]` entries are filtered out.
 */
export function validateForm(
  formData: Record<string, any>,
  schema: Record<string, FieldDef>,
): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [name, def] of Object.entries(schema)) {
    if (!def) continue
    const errs = validateField(name, formData[name], def, formData)
    if (errs.length) out[name] = errs
  }
  return out
}

/** True when the error map has at least one field with errors. */
export function hasErrors(errors: Record<string, string[]>): boolean {
  return Object.values(errors).some((list) => list && list.length > 0)
}
