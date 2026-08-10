import type { ModuleManifest } from '../types'
import type { ValidationIssue } from './types'

const CODE_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(-[\w.]+)?$/
const VALID_LOAD_ORDERS = new Set(['first', 'normal', 'last'])

const APP_REQUIRED_FIELDS: Array<keyof NonNullable<ModuleManifest['app']>> = [
  'icon', 'color', 'sequence', 'category', 'description',
]

export class ManifestValidator {
  static validate(raw: any, manifestPath: string): ValidationIssue[] {
    const issues: ValidationIssue[] = []
    const at = (field: string) => `manifest(${manifestPath}).${field}`

    if (!raw || typeof raw !== 'object') {
      return [{ severity: 'error', category: 'manifest', path: manifestPath, message: 'Manifest is not an object' }]
    }

    if (!raw.name || typeof raw.name !== 'string') {
      issues.push({ severity: 'error', category: 'manifest', path: at('name'), message: 'Required string field "name"' })
    }

    if (!raw.code || typeof raw.code !== 'string') {
      issues.push({ severity: 'error', category: 'manifest', path: at('code'), message: 'Required string field "code"' })
    } else if (!CODE_PATTERN.test(raw.code) && !raw.code.startsWith('@')) {
      issues.push({ severity: 'error', category: 'manifest', path: at('code'), message: `"code" must be lowercase alphanumeric/underscore (got "${raw.code}")` })
    }

    if (!raw.version || typeof raw.version !== 'string') {
      issues.push({ severity: 'warning', category: 'manifest', path: at('version'), message: 'Missing "version" — will default to 1.0.0' })
    } else if (!SEMVER_PATTERN.test(raw.version)) {
      issues.push({ severity: 'warning', category: 'manifest', path: at('version'), message: `"version" should be semver (got "${raw.version}")` })
    }

    if (raw.system !== undefined && typeof raw.system !== 'boolean') {
      issues.push({ severity: 'error', category: 'manifest', path: at('system'), message: '"system" must be a boolean' })
    }

    if (raw.application !== undefined && typeof raw.application !== 'boolean') {
      issues.push({ severity: 'error', category: 'manifest', path: at('application'), message: '"application" must be a boolean' })
    }

    if (raw.extends !== undefined) {
      if (!Array.isArray(raw.extends)) {
        issues.push({ severity: 'error', category: 'manifest', path: at('extends'), message: '"extends" must be an array of app codes' })
      } else {
        for (let i = 0; i < raw.extends.length; i++) {
          if (typeof raw.extends[i] !== 'string') {
            issues.push({ severity: 'error', category: 'manifest', path: at(`extends[${i}]`), message: 'Extended app code must be a string' })
          }
        }
      }
    }

    if (raw.loadOrder !== undefined && !VALID_LOAD_ORDERS.has(raw.loadOrder)) {
      issues.push({ severity: 'error', category: 'manifest', path: at('loadOrder'), message: `"loadOrder" must be one of: first, normal, last` })
    }

    if (raw.moduleClass !== undefined && raw.moduleClass !== null && typeof raw.moduleClass !== 'string') {
      issues.push({ severity: 'error', category: 'manifest', path: at('moduleClass'), message: '"moduleClass" must be a string or null' })
    }

    if (raw.dependencies !== undefined) {
      if (!Array.isArray(raw.dependencies)) {
        issues.push({ severity: 'error', category: 'manifest', path: at('dependencies'), message: '"dependencies" must be an array of module codes' })
      } else {
        for (let i = 0; i < raw.dependencies.length; i++) {
          if (typeof raw.dependencies[i] !== 'string') {
            issues.push({ severity: 'error', category: 'manifest', path: at(`dependencies[${i}]`), message: 'Dependency must be a module-code string' })
          }
        }
      }
    }

    if (raw.models !== undefined && !Array.isArray(raw.models)) {
      issues.push({ severity: 'error', category: 'manifest', path: at('models'), message: '"models" must be an array of table names' })
    }

    if (raw.data !== undefined && !Array.isArray(raw.data)) {
      issues.push({ severity: 'error', category: 'manifest', path: at('data'), message: '"data" must be an array of file paths' })
    }

    if (raw.app !== undefined) {
      if (typeof raw.app !== 'object' || Array.isArray(raw.app)) {
        issues.push({ severity: 'error', category: 'manifest', path: at('app'), message: '"app" must be an object' })
      } else {
        for (const field of APP_REQUIRED_FIELDS) {
          if (raw.app[field] === undefined || raw.app[field] === null || raw.app[field] === '') {
            issues.push({ severity: 'error', category: 'manifest', path: at(`app.${field}`), message: `Required app field "${field}" is missing` })
          }
        }
        if (raw.app.sequence !== undefined && typeof raw.app.sequence !== 'number') {
          issues.push({ severity: 'error', category: 'manifest', path: at('app.sequence'), message: '"app.sequence" must be a number' })
        }
        if (raw.app.color !== undefined && typeof raw.app.color === 'string' && !/^#[0-9a-fA-F]{3,8}$/.test(raw.app.color)) {
          issues.push({ severity: 'warning', category: 'manifest', path: at('app.color'), message: `"app.color" should be a hex string like "#6366f1" (got "${raw.app.color}")` })
        }
      }
    }

    // application=true without an app block is suspicious — the launcher
    // needs at least an icon and color to render anything useful.
    if (raw.application === true && !raw.app) {
      issues.push({ severity: 'error', category: 'manifest', path: at('application'), message: 'application=true requires an "app" block (icon, color, sequence, category, description) for the launcher tile' })
    }

    // STRICT OPT-IN: an `app` block on its own does NOT make a module
    // an app — `application` must be declared explicitly. This forces
    // authors to make an intentional choice between "show in launcher"
    // and "purely metadata for some other UI" (badges, internal pickers).
    if (raw.app && raw.application === undefined) {
      issues.push({ severity: 'error', category: 'manifest', path: at('application'), message: 'Manifest has an "app" block but does not declare "application". Add "application": true to show in App Launcher, or "application": false to keep the metadata but stay hidden.' })
    }

    // A module declaring `extends` is an extension/inheritance — it injects
    // into another app's menus. Having its own `app` block contradicts that
    // role. Allow it (some authors split a multi-tenant ecosystem this way)
    // but surface the ambiguity so it's an intentional choice.
    if (Array.isArray(raw.extends) && raw.extends.length > 0 && raw.app) {
      issues.push({ severity: 'warning', category: 'manifest', path: at('extends'), message: `Module declares both "extends": [${raw.extends.join(', ')}] and its own "app" block — set "application: false" if this is purely an extension, or remove "extends" if this is a standalone app` })
    }

    // An extension that depends on the app it extends should also list it
    // in `dependencies` — without that, load order isn't guaranteed.
    if (Array.isArray(raw.extends) && Array.isArray(raw.dependencies)) {
      for (const target of raw.extends) {
        if (typeof target === 'string' && !raw.dependencies.includes(target)) {
          issues.push({ severity: 'warning', category: 'manifest', path: at('extends'), message: `Extends "${target}" but does not depend on it — add to "dependencies" so it loads first` })
        }
      }
    }

    // System modules CAN expose an app block (e.g. base → Settings),
    // but flag it so authors are intentional about it. Any explicit
    // `application` value (true or false) counts as confirmation —
    // only the ambiguous undefined case warrants a warning.
    if (raw.system === true && raw.app && raw.application === undefined) {
      issues.push({ severity: 'warning', category: 'manifest', path: at('app'), message: 'System module exposes an app block — set "application: false" to hide from launcher, or "application: true" to confirm intent' })
    }

    return issues
  }
}
