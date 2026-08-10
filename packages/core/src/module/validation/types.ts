export type IssueSeverity = 'error' | 'warning'

export type IssueCategory = 'view' | 'menu' | 'action' | 'data' | 'manifest'

export interface ValidationIssue {
  severity: IssueSeverity
  category: IssueCategory
  /** Dot-path to the offending element, e.g. "views[crmlead.form].fields.fooBar" */
  path: string
  message: string
}

export interface ValidationReport {
  module: string
  valid: boolean
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
  itemsChecked: number
  durationMs: number
  /** Present only when autofix ran. */
  autofix?: AutoFixSummary
}

export interface ValidationOptions {
  /** If true, errors abort seeding. Default: false (lenient) */
  strict?: boolean
  /** Skip specific categories */
  skip?: IssueCategory[]
  /** Whether to validate data file records. Default: true */
  validateDataFiles?: boolean
  /**
   * Every table name declared by any discovered module (loaded or
   * not). Lets the view validator treat relations to declared-but-
   * unloaded tables as valid cross-module relations rather than typos.
   */
  knownTables?: Set<string>
  /**
   * If true, run AutoFixer over the collected issues and write safe
   * corrections back to disk (many2one relation inference, relation
   * typo fixes). Default: false. Set BUILDLISH_VALIDATE_AUTOFIX=1
   * env var to opt in from the CLI.
   */
  autofix?: boolean
  /** With autofix, log what would change but don't write. Default: false. */
  autofixDryRun?: boolean
}

export interface AutoFixSummary {
  /** Number of fixes actually written to disk. */
  applied: number
  /** Number of matches that had a suggestion but weren't applied (dryRun or ambiguous). */
  suggested: number
  /** Per-fix details for logging. */
  entries: Array<{
    module: string
    file?: string
    kind: string
    message: string
    applied: boolean
  }>
}
