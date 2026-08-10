/**
 * AutoFixer — deterministic corrections for a subset of validation
 * issues.
 *
 * Design principles:
 *   • Only fix when the correction is UNAMBIGUOUS. If two plausible
 *     candidates exist (edit distance 1 to two different tables),
 *     surface a suggestion in the issue payload instead of picking.
 *   • Never touch model.ts files. Schemas are the source of truth;
 *     drift means the VIEW / MENU / DATA file needs to match, not
 *     the other way around.
 *   • Write back with minimal-diff edits — preserve indentation,
 *     trailing commas, and comment layout. String replacement (not
 *     AST rewrite) so the file stays legible in code review.
 *   • Every fix returns a rich record so the caller can log it,
 *     write a report, or roll back.
 *
 * Fix kinds implemented:
 *   1. `many2one_missing_relation` → infer from field naming
 *      convention (`ownerUserId` → `users`, `companyId` → `companies`,
 *      `contactId` → `contacts`). Sourced from the manifest's
 *      declared `models[]` list of every discovered module.
 *   2. `relation_typo` → single-nearest-match by edit distance ≤ 2
 *      to a known table name (from `knownTables`). Skips when the
 *      distance is tied.
 */
import fs from 'fs'
import path from 'path'
import type { ValidationIssue } from './types'

export interface AutoFixResult {
  /** The original issue this fix targeted. */
  issue: ValidationIssue
  /** File path that was modified. */
  file?: string
  /** What kind of fix was applied. */
  kind:
    | 'many2one_relation_inferred'    // added relation: '<t>' via naming convention
    | 'many2one_reference_renamed'    // renamed `reference: '<t>'` → `relation: '<t>'`
    | 'relation_typo_corrected'       // fixed a bad table name via edit-distance
    | 'suggestion_only'               // matched a rule but declined to auto-apply
    | 'skipped'                       // no rule matched, or source pattern not found
  /** Before → after (short strings for logs). */
  before?: string
  after?: string
  /** Human-readable summary. */
  message: string
  /** Set when the fix was written to disk. */
  applied: boolean
}

export interface AutoFixOptions {
  /** Only report what would change; don't write files. Default false. */
  dryRun?: boolean
  /** Known table names across all discovered manifests + registered models. */
  knownTables: Set<string>
  /** Module directory root — every write is confined here. */
  modulePath: string
}

// ── Naming conventions used for relation inference ─────────────────
//
// Each entry maps a field-name suffix (case-insensitive) to a
// canonical table. Order matters — first match wins, so put the
// longer / more specific suffixes first (`OwnerUserId` before `UserId`).
const RELATION_HINTS: Array<{ suffix: string; table: string }> = [
  { suffix: 'companyid',       table: 'companies' },
  { suffix: 'branchid',        table: 'branches' },
  { suffix: 'departmentid',    table: 'hr_departments' },
  { suffix: 'employeeid',      table: 'hr_employees' },
  { suffix: 'roleid',          table: 'roles' },
  { suffix: 'permissionid',    table: 'permissions' },
  { suffix: 'groupid',         table: 'groups' },
  { suffix: 'personaid',       table: 'personas' },
  { suffix: 'contactid',       table: 'contacts' },
  { suffix: 'tagid',           table: 'contact_tags' },
  { suffix: 'currencyid',      table: 'currencies' },
  { suffix: 'countryid',       table: 'countries' },
  { suffix: 'stateid',         table: 'states' },
  { suffix: 'cityid',          table: 'cities' },
  { suffix: 'languageid',      table: 'languages' },
  { suffix: 'timezoneid',      table: 'timezones' },
  { suffix: 'workflowid',      table: 'workflow_workflows' },
  { suffix: 'productid',       table: 'products' },
  { suffix: 'categoryid',      table: 'product_categories' },
  // Generic *UserId — most-common suffix; put last so it doesn't
  // shadow more-specific matches like `approvedByUserId` (which
  // still resolves to `users`).
  { suffix: 'userid',          table: 'users' },
]

/**
 * Try to infer a `relation` for a many2one field from its name.
 * Returns undefined when no convention matches — caller should leave
 * the warning intact for the human.
 */
export function inferRelation(fieldName: string, knownTables?: Set<string>): string | undefined {
  const lower = fieldName.toLowerCase()
  for (const hint of RELATION_HINTS) {
    if (lower.endsWith(hint.suffix)) {
      // Only accept if the target table is actually declared somewhere
      // (or the caller doesn't gate on that). Prevents guessing a
      // relation to a table that will never exist.
      if (!knownTables || knownTables.has(hint.table)) return hint.table
    }
  }
  return undefined
}

/**
 * Nearest-match table by edit distance ≤ threshold. Returns undefined
 * when the best two candidates tie, when the closest is beyond the
 * threshold, or when the input is already a known table.
 */
export function suggestTable(input: string, knownTables: Set<string>, threshold = 2): string | undefined {
  if (knownTables.has(input)) return undefined  // already valid
  let best: { table: string; d: number } | null = null
  let second: { table: string; d: number } | null = null
  for (const t of knownTables) {
    const d = levenshtein(input, t)
    if (d > threshold) continue
    if (!best || d < best.d) { second = best; best = { table: t, d } }
    else if (!second || d < second.d) { second = { table: t, d } }
  }
  if (!best) return undefined
  // Reject when the two closest are tied — could be either.
  if (second && second.d === best.d) return undefined
  return best.table
}

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length
  if (!m) return n; if (!n) return m
  const dp: number[] = new Array(n + 1)
  for (let j = 0; j <= n; j++) dp[j] = j
  for (let i = 1; i <= m; i++) {
    let prev = dp[0]!; dp[0] = i
    for (let j = 1; j <= n; j++) {
      const cur = dp[j]!
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1
      dp[j] = Math.min(dp[j]! + 1, dp[j - 1]! + 1, prev + cost)
      prev = cur
    }
  }
  return dp[n]!
}

// ── File rewrites ─────────────────────────────────────────────────

/**
 * Add `relation: '<table>'` to a many2one field object in a view file.
 *
 * Match strategy: find the block `<fieldName>: { … type: 'many2one' … }`
 * without a `relation:` inside, then insert the property just before
 * the closing brace. Preserves indentation. Bails out (returns null)
 * if the pattern is ambiguous — e.g. the same field name appears in
 * multiple objects. That's why we require the type:'many2one' anchor.
 */
export function addRelationToViewField(source: string, fieldName: string, table: string): string | null {
  // Find every occurrence of the field key, take the first one whose
  // object contains `type: 'many2one'` and lacks `relation:`.
  // Regex crafted to be tolerant of whitespace + property order.
  const keyRe = new RegExp(`(\\b${fieldName}\\b\\s*:\\s*\\{)([^{}]*?)(\\})`, 'g')
  let match: RegExpExecArray | null
  const replacements: Array<{ start: number; end: number; text: string }> = []
  while ((match = keyRe.exec(source))) {
    const [full, prefix, body, suffix] = match
    if (!/type\s*:\s*['"]many2one['"]/.test(body!)) continue
    if (/\brelation\s*:/.test(body!)) continue
    // Insert `relation: '<table>',` at the start of the body. Uses the
    // body's leading whitespace so nested indentation stays intact.
    const bodyLeading = (body!.match(/^\s*/)?.[0]) || ' '
    const inserted = `${prefix}${bodyLeading}relation: '${table}',${body}${suffix}`
    replacements.push({ start: match.index, end: match.index + full!.length, text: inserted })
  }
  if (replacements.length === 0) return null
  // Apply from the end so indices stay valid.
  let out = source
  for (let i = replacements.length - 1; i >= 0; i--) {
    const r = replacements[i]!
    out = out.slice(0, r.start) + r.text + out.slice(r.end)
  }
  return out
}

/**
 * Rename `reference: '<t>'` → `relation: '<t>'` inside a specific
 * many2one field. Common in modules that copy schema conventions
 * (where `reference` is the DB fkey key) into view definitions
 * (where `relation` is the correct key).
 *
 * Scoped by field name so we don't rename `reference:` inside
 * unrelated field objects — same anchor strategy as
 * addRelationToViewField.
 */
export function renameReferenceToRelation(source: string, fieldName: string): { source: string; table: string } | null {
  const keyRe = new RegExp(`(\\b${fieldName}\\b\\s*:\\s*\\{)([^{}]*?)(\\})`, 'g')
  let match: RegExpExecArray | null
  const replacements: Array<{ start: number; end: number; text: string; table: string }> = []
  while ((match = keyRe.exec(source))) {
    const [full, prefix, body, suffix] = match
    if (!/type\s*:\s*['"]many2one['"]/.test(body!)) continue
    if (/\brelation\s*:/.test(body!)) continue
    const refMatch = body!.match(/\breference\s*:\s*(['"])([^'"]+)\1/)
    if (!refMatch) continue
    const table = refMatch[2]!
    const newBody = body!.replace(/\breference(\s*:)/, 'relation$1')
    replacements.push({
      start: match.index,
      end: match.index + full!.length,
      text: `${prefix}${newBody}${suffix}`,
      table,
    })
  }
  if (replacements.length === 0) return null
  let out = source
  let firstTable = replacements[0]!.table
  for (let i = replacements.length - 1; i >= 0; i--) {
    const r = replacements[i]!
    out = out.slice(0, r.start) + r.text + out.slice(r.end)
  }
  return { source: out, table: firstTable }
}

/**
 * Replace `relation: 'oldTable'` → `relation: 'newTable'` throughout
 * a view file. All occurrences — not just the first — because a wrong
 * table code usually infects multiple views in the same file.
 */
export function fixRelationTypo(source: string, oldTable: string, newTable: string): string | null {
  const re = new RegExp(`(relation\\s*:\\s*['"])${escapeRegex(oldTable)}(['"])`, 'g')
  if (!re.test(source)) return null
  return source.replace(re, `$1${newTable}$2`)
}

function escapeRegex(s: string): string { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }

// ── Fixer orchestrator ────────────────────────────────────────────

/**
 * Run over a list of validation issues and attempt an auto-fix for
 * each one that matches a known pattern. Returns per-issue results;
 * callers should surface these in the validation report.
 *
 * File I/O:
 *   • Fixes are applied per FILE — we read once, apply all matching
 *     issues that target the same file, then write once. Keeps the
 *     on-disk source consistent when multiple fields need fixing.
 *   • `dryRun` skips the write step. Useful for `pnpm validate` to
 *     preview without touching files.
 */
export async function autoFixIssues(
  issues: ValidationIssue[],
  opts: AutoFixOptions,
): Promise<AutoFixResult[]> {
  const results: AutoFixResult[] = []

  // Group by target file. Only view issues carry a file path today —
  // menus/actions are single-file JSON blobs whose path is trivially
  // derivable from modulePath, so we assemble those on the fly.
  const perFile = new Map<string, ValidationIssue[]>()
  const viewsFile = findFirstExisting([
    path.join(opts.modulePath, 'views', 'index.ts'),
    path.join(opts.modulePath, 'views', 'index.js'),
  ])

  for (const issue of issues) {
    let target: string | null = null
    if (issue.category === 'view') target = viewsFile
    if (!target) { results.push({ issue, kind: 'skipped', message: 'no target file', applied: false }); continue }
    if (!perFile.has(target)) perFile.set(target, [])
    perFile.get(target)!.push(issue)
  }

  for (const [file, group] of perFile) {
    let source: string
    try { source = fs.readFileSync(file, 'utf8') } catch {
      for (const issue of group) results.push({ issue, kind: 'skipped', message: `cannot read ${file}`, applied: false })
      continue
    }
    let next = source
    const applied: AutoFixResult[] = []

    for (const issue of group) {
      const r = applyOneFix(issue, next, opts)
      const isMutation =
        r.kind === 'many2one_relation_inferred' ||
        r.kind === 'many2one_reference_renamed' ||
        r.kind === 'relation_typo_corrected'
      if (isMutation && r.after != null) {
        next = r.after
        r.file = file
        applied.push(r)
        continue
      }
      results.push({ ...r, file })
    }

    if (next !== source) {
      if (!opts.dryRun) fs.writeFileSync(file, next, 'utf8')
      for (const r of applied) results.push({ ...r, applied: !opts.dryRun })
    } else {
      for (const r of applied) results.push({ ...r, applied: false })
    }
  }

  return results
}

/** Single-issue fix decision. Doesn't write; returns the proposed
 *  new source (or null when nothing to do). */
function applyOneFix(
  issue: ValidationIssue,
  source: string,
  opts: AutoFixOptions,
): AutoFixResult & { after?: string } {
  // 1. many2one missing `relation`
  const missingRelMatch = issue.message.match(/many2one field "([^"]+)" is missing "relation" property/)
  if (missingRelMatch) {
    const fieldName = missingRelMatch[1]!

    // 1a. First try the `reference:` → `relation:` rename. When the
    // view field already carries `reference: '<t>'`, the intent is
    // obvious — the author used the wrong property name. This is
    // always safer than naming-convention inference and doesn't
    // need `knownTables` to be populated.
    const renamed = renameReferenceToRelation(source, fieldName)
    if (renamed) {
      return {
        issue, kind: 'many2one_reference_renamed', applied: false,
        before: `${fieldName}: { reference: '${renamed.table}', ... }`,
        after: renamed.source,
        message: `renamed reference→relation for ${fieldName} (table: ${renamed.table})`,
      }
    }

    // 1b. Otherwise fall back to naming-convention inference.
    const guess = inferRelation(fieldName, opts.knownTables)
    if (!guess) {
      return {
        issue, kind: 'suggestion_only', applied: false,
        message: `no naming-convention match for "${fieldName}" — leave for human`,
      }
    }
    const next = addRelationToViewField(source, fieldName, guess)
    if (next == null) {
      return {
        issue, kind: 'skipped', applied: false,
        message: `field "${fieldName}" found in source but rewrite pattern failed — inspect manually`,
      }
    }
    return {
      issue, kind: 'many2one_relation_inferred', applied: false,
      before: `${fieldName}: { type: 'many2one', ... }`,
      after: next,
      message: `inferred relation "${guess}" for ${fieldName}`,
    }
  }

  // 2. relation typo → nearest known table
  const badRelMatch = issue.message.match(/Relation "([^"]+)" not found in ModelRegistry/)
  if (badRelMatch) {
    const bad = badRelMatch[1]!
    const suggestion = suggestTable(bad, opts.knownTables)
    if (!suggestion) {
      return {
        issue, kind: 'suggestion_only', applied: false,
        message: `no unambiguous replacement for "${bad}"`,
      }
    }
    const next = fixRelationTypo(source, bad, suggestion)
    if (next == null) {
      return {
        issue, kind: 'skipped', applied: false,
        message: `couldn't locate 'relation: "${bad}"' pattern in source`,
      }
    }
    return {
      issue, kind: 'relation_typo_corrected', applied: false,
      before: bad, after: next,
      message: `replaced relation "${bad}" → "${suggestion}"`,
    }
  }

  return { issue, kind: 'skipped', applied: false, message: 'no auto-fix rule for this issue' }
}

function findFirstExisting(candidates: string[]): string | null {
  for (const c of candidates) {
    try { if (fs.statSync(c).isFile()) return c } catch { /* ignore */ }
  }
  return null
}
