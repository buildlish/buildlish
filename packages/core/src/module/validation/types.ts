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
}

export interface ValidationOptions {
  /** If true, errors abort seeding. Default: false (lenient) */
  strict?: boolean
  /** Skip specific categories */
  skip?: IssueCategory[]
  /** Whether to validate data file records. Default: true */
  validateDataFiles?: boolean
}
