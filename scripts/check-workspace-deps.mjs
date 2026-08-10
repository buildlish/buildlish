#!/usr/bin/env node
/**
 * check-workspace-deps — prevents the "Cannot find package
 * '@buildlish/module-X'" class of runtime failure.
 *
 * Root cause it guards against: a module's source imports a
 * workspace package (`@buildlish/...`) that is NOT declared in its
 * own package.json dependencies. pnpm then never symlinks it, so
 * the import resolves at type-check time (path mapping / hoisting)
 * but throws at runtime when the module loads — exactly how
 * commerce.storefront failed.
 *
 * What it does: for every workspace package, scan its TS/TSX source
 * for `@buildlish/*` imports and assert each is listed in some
 * dependency field of that package's package.json. Reports every
 * undeclared import and exits non-zero so CI / a pre-push hook can
 * block the merge.
 *
 * Usage:  node scripts/check-workspace-deps.mjs [--fix]
 *   --fix  add each missing dep as "workspace:*" to package.json
 *          (still run `pnpm install` afterwards to link them)
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FIX = process.argv.includes('--fix')
const IMPORT_RE = /@buildlish\/[a-z0-9-]+/g
const SRC_EXT = new Set(['.ts', '.tsx', '.mts', '.cts'])

/** Recursively collect every package.json (skipping node_modules / dist / hidden). */
function findPackages(dir, out = []) {
  let entries
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name === 'dist' || e.name.startsWith('.')) continue
    const full = join(dir, e.name)
    if (e.isDirectory()) findPackages(full, out)
    else if (e.name === 'package.json') out.push(full)
  }
  return out
}

/**
 * Collect REQUIRED @buildlish/* imports from a package's source.
 *
 * Flags only STATIC top-level imports:
 *   - `import ... from '@buildlish/x'`
 *   - `export ... from '@buildlish/x'`
 *
 * These execute unconditionally the moment the module is evaluated,
 * so an undeclared one crashes module load under pnpm's strict
 * resolution — exactly how commerce.storefront failed.
 *
 * Dynamic `import('@buildlish/x')` and `require(...)` are call-time
 * and, by convention here, wrapped in try/catch or `.catch()` to
 * degrade gracefully (e.g. discuss→ai). They don't crash load, so
 * they are intentionally NOT flagged — declaring them would force
 * unwanted hard coupling / load-order constraints.
 */
function collectImports(pkgDir) {
  const required = new Set()
  const walk = (dir, isRoot) => {
    // Stop at nested workspace boundaries: a subdirectory with its own
    // package.json is a SEPARATE package — its imports are its own, not
    // this one's. (e.g. modules/discuss owns modules/discuss/modules/meta.)
    if (!isRoot && existsSync(join(dir, 'package.json'))) return
    let entries
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === 'dist' || e.name.startsWith('.')) continue
      const full = join(dir, e.name)
      if (e.isDirectory()) walk(full, false)
      else if (SRC_EXT.has(full.slice(full.lastIndexOf('.')))) {
        let text
        try { text = readFileSync(full, 'utf8') } catch { continue }
        // Static import/export ... from '@buildlish/x' (excludes the
        // call-form `import(...)`, which is dynamic/guarded).
        for (const m of text.matchAll(/(?:^|\n)\s*(?:import|export)\b[^\n;]*?\bfrom\s*['"](@buildlish\/[a-z0-9-]+)['"]/g)) required.add(m[1])
      }
    }
  }
  walk(pkgDir, true)
  return required
}

const pkgs = findPackages(join(ROOT, 'modules'))
  .concat(findPackages(join(ROOT, 'packages')))
  .concat(findPackages(join(ROOT, 'services')))

// Map of every workspace package name → path (so we only flag imports
// that are REAL workspace packages, not third-party @buildlish names).
const workspaceNames = new Set()
for (const p of pkgs) {
  try { const j = JSON.parse(readFileSync(p, 'utf8')); if (j.name) workspaceNames.add(j.name) } catch { /* skip */ }
}

let problems = 0
let fixedCount = 0
for (const pkgPath of pkgs) {
  let json
  try { json = JSON.parse(readFileSync(pkgPath, 'utf8')) } catch { continue }
  if (!json.name) continue
  const declared = new Set([
    ...Object.keys(json.dependencies || {}),
    ...Object.keys(json.devDependencies || {}),
    ...Object.keys(json.peerDependencies || {}),
    ...Object.keys(json.optionalDependencies || {}),
  ])
  const imports = collectImports(dirname(pkgPath))
  const missing = []
  for (const imp of imports) {
    if (imp === json.name) continue            // self-import
    if (!workspaceNames.has(imp)) continue     // not a workspace package — skip
    if (!declared.has(imp)) missing.push(imp)
  }
  if (missing.length) {
    problems += missing.length
    console.log(`\n✗ ${json.name}`)
    for (const m of missing.sort()) console.log(`    missing dependency: ${m}`)
    if (FIX) {
      json.dependencies = json.dependencies || {}
      for (const m of missing) { json.dependencies[m] = 'workspace:*'; fixedCount++ }
      writeFileSync(pkgPath, JSON.stringify(json, null, 2) + '\n')
    }
  }
}

if (problems === 0) {
  console.log('✓ All workspace imports are declared in package.json dependencies.')
  process.exit(0)
}
console.log(`\n${problems} undeclared workspace import(s) found across ${pkgs.length} packages.`)
if (FIX) {
  console.log(`Added ${fixedCount} dependency entries. Now run: pnpm install`)
  process.exit(0)
}
console.log('Run with --fix to add them automatically, then `pnpm install`.')
process.exit(1)
