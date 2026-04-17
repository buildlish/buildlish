import { Command } from 'commander'
import { execSync } from 'child_process'
import ora from 'ora'
import inquirer from 'inquirer'
import { getProjectRoot } from '../utils/paths.js'
import { bootstrap, getDb, getLoader, getApp } from '../bootstrap.js'
import { ui } from '../utils/ui.js'
import fs from 'fs'
import path from 'path'

function getVersion(cmd: string): string {
  try {
    return execSync(cmd, { encoding: 'utf-8' }).trim()
  } catch {
    return 'not installed'
  }
}

export function registerInfoCommands(program: Command) {
  program
    .command('info')
    .description('Show system and project information')
    .action(async () => {
      ui.banner()
      ui.title('System Info')
      ui.label('Node.js', getVersion('node -v'))
      ui.label('pnpm', getVersion('pnpm -v'))
      ui.label('TypeScript', getVersion('npx tsc -v'))
      ui.label('Project Root', getProjectRoot())

      // Read project version
      try {
        const pkg = JSON.parse(fs.readFileSync(path.join(getProjectRoot(), 'package.json'), 'utf-8'))
        ui.label('Project', `${pkg.name} v${pkg.version}`)
      } catch { /* ignore */ }

      // DB status
      ui.blank()
      ui.title('Services')
      try {
        await bootstrap({ db: true })
        const dbConn = await getDb()
        await dbConn.execute('SELECT 1')
        ui.label('PostgreSQL', 'Connected')
      } catch {
        ui.label('PostgreSQL', 'Disconnected')
      }

      // Redis status
      try {
        const { cache } = await import('@buildlish/core')
        const healthy = await cache.healthCheck()
        ui.label('Redis', healthy ? 'Connected' : 'Disconnected')
      } catch {
        ui.label('Redis', 'Disconnected')
      }

      // Module count
      const modulesDir = path.join(getProjectRoot(), 'modules')
      if (fs.existsSync(modulesDir)) {
        const modules = fs.readdirSync(modulesDir).filter(d => {
          const manifestPath = path.join(modulesDir, d, 'manifest.json')
          return fs.existsSync(manifestPath)
        })
        ui.blank()
        ui.label('Modules', String(modules.length))
      }

      ui.blank()
      process.exit(0)
    })

  const mod = program.command('module').description('Module management')

  mod.command('list')
    .alias('ls')
    .description('List all installed modules')
    .action(async () => {
      const spinner = ora('Loading modules...').start()
      try {
        const modulesDir = path.join(getProjectRoot(), 'modules')
        const dirs = fs.readdirSync(modulesDir).filter(d => {
          return fs.existsSync(path.join(modulesDir, d, 'manifest.json'))
        })

        spinner.stop()
        ui.title('Installed Modules')

        const rows: string[][] = []
        for (const dir of dirs) {
          const manifest = JSON.parse(
            fs.readFileSync(path.join(modulesDir, dir, 'manifest.json'), 'utf-8')
          )
          rows.push([
            manifest.code || dir,
            manifest.name || dir,
            manifest.version || '1.0.0',
            manifest.category || '-',
            manifest.system ? 'system' : 'addon'
          ])
        }

        ui.table(['Code', 'Name', 'Version', 'Category', 'Type'], rows)
        ui.blank()
        ui.info(`Total: ${rows.length} modules`)
        ui.blank()
      } catch (error: any) {
        spinner.fail(`Failed to list modules: ${error.message}`)
        process.exit(1)
      }
      process.exit(0)
    })

  mod.command('install')
    .description('Install an addon module')
    .argument('<path>', 'Path to the addon module directory')
    .action(async (addonPath: string) => {
      const spinner = ora('Installing module...').start()
      try {
        const resolvedPath = path.resolve(addonPath)
        if (!fs.existsSync(resolvedPath)) {
          throw new Error(`Path not found: ${resolvedPath}`)
        }

        const manifestPath = path.join(resolvedPath, 'manifest.json')
        if (!fs.existsSync(manifestPath)) {
          throw new Error('No manifest.json found in addon directory')
        }

        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
        const targetDir = path.join(getProjectRoot(), 'modules', manifest.code || path.basename(resolvedPath))

        if (fs.existsSync(targetDir)) {
          throw new Error(`Module already exists at ${targetDir}`)
        }

        // Copy module
        fs.cpSync(resolvedPath, targetDir, { recursive: true })
        spinner.succeed(`Module "${manifest.name || manifest.code}" installed to ${targetDir}`)
        ui.info('Run `pnpm install` to link dependencies, then restart the server.')
      } catch (error: any) {
        spinner.fail(`Install failed: ${error.message}`)
        process.exit(1)
      }
      process.exit(0)
    })

  // ── Module Upgrade ──

  mod.command('upgrade')
    .description('Upgrade a module: re-read manifest, sync schema, re-seed views/menus/actions/data')
    .argument('<code>', 'Module code to upgrade (e.g. crm, sales, base)')
    .option('-a, --all', 'Upgrade all loaded modules')
    .action(async (code: string, opts: { all?: boolean }) => {
      const spinner = ora('Bootstrapping...').start()
      try {
        await bootstrap({ db: true, modules: true, tolerant: true })
        const loader = getLoader()
        const app = getApp()
        if (!loader) throw new Error('ModuleLoader not available')

        if (opts.all) {
          spinner.text = 'Upgrading all modules...'
          const result = await loader.reloadModules(app)
          spinner.stop()
          ui.title('Reload Results')
          if (result.installed.length > 0) {
            ui.success(`Installed: ${result.installed.join(', ')}`)
          }
          if (result.upgraded.length > 0) {
            ui.success(`Upgraded: ${result.upgraded.join(', ')}`)
          }
          if (result.failed.length > 0) {
            for (const f of result.failed) {
              ui.error(f)
            }
          }
          if (result.installed.length === 0 && result.upgraded.length === 0 && result.failed.length === 0) {
            ui.info('No modules to upgrade.')
          }
        } else {
          spinner.text = `Upgrading module "${code}"...`
          let result = await loader.upgradeModule(code, app)

          // If module is not loaded (e.g. disabled in DB), try installing it
          if (!result.success && result.message.includes('not loaded')) {
            spinner.text = `Module "${code}" not loaded — installing...`
            result = await loader.installModule(code, app)
          }

          if (result.success) {
            spinner.succeed(result.message)
          } else {
            spinner.fail(result.message)
            process.exit(1)
          }
        }

        ui.blank()
      } catch (error: any) {
        spinner.fail(`Upgrade failed: ${error.message}`)
        process.exit(1)
      }
      process.exit(0)
    })

  // ── Module Uninstall ──

  mod.command('uninstall')
    .alias('remove')
    .description('Uninstall a module: remove seeded data, drop tables, deregister models')
    .argument('<code>', 'Module code to uninstall')
    .option('-y, --yes', 'Skip confirmation prompt')
    .option('--keep-files', 'Keep module files on disk (only remove from DB)')
    .action(async (code: string, opts: { yes?: boolean; keepFiles?: boolean }) => {
      // Verify module exists on disk
      const modulesDir = path.join(getProjectRoot(), 'modules')
      const modulePath = path.join(modulesDir, code)
      const manifestPath = path.join(modulePath, 'manifest.json')

      if (!fs.existsSync(manifestPath)) {
        ui.error(`Module "${code}" not found at ${modulePath}`)
        process.exit(1)
      }

      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))

      if (manifest.system) {
        ui.error(`Cannot uninstall system module "${code}"`)
        process.exit(1)
      }

      // Confirmation
      if (!opts.yes) {
        ui.warn(`This will uninstall module "${manifest.name || code}" (${code}):`)
        ui.dim('- Remove all seeded views, menus, actions, and data records')
        if (manifest.models?.length) {
          ui.dim(`- Drop tables: ${manifest.models.join(', ')}`)
        }
        if (!opts.keepFiles) {
          ui.dim(`- Delete module files from ${modulePath}`)
        }
        ui.blank()

        const { confirm } = await inquirer.prompt([{
          type: 'confirm',
          name: 'confirm',
          message: `Are you sure you want to uninstall "${code}"?`,
          default: false,
        }])

        if (!confirm) {
          ui.info('Cancelled.')
          process.exit(0)
        }
      }

      const spinner = ora('Bootstrapping...').start()
      try {
        await bootstrap({ db: true, modules: true, tolerant: true })
        const loader = getLoader()
        if (!loader) throw new Error('ModuleLoader not available')

        spinner.text = `Uninstalling module "${code}"...`
        const result = await loader.uninstallModule(code)

        if (result.success) {
          // Remove files from disk unless --keep-files
          if (!opts.keepFiles && fs.existsSync(modulePath)) {
            fs.rmSync(modulePath, { recursive: true, force: true })
            spinner.succeed(`${result.message} Files removed.`)
          } else {
            spinner.succeed(result.message)
          }
        } else {
          spinner.fail(result.message)
          process.exit(1)
        }

        ui.blank()
      } catch (error: any) {
        spinner.fail(`Uninstall failed: ${error.message}`)
        process.exit(1)
      }
      process.exit(0)
    })

  // ── Module Validate ──

  mod.command('validate')
    .description('Validate module definitions (views, menus, actions, data) without seeding')
    .argument('[code]', 'Module code to validate (omit for all modules)')
    .action(async (code?: string) => {
      const spinner = ora('Bootstrapping...').start()
      try {
        // Use tolerant mode so system module failures don't crash the CLI
        await bootstrap({ db: true, modules: true, tolerant: true })
        const { ModuleValidationEngine } = await import('@buildlish/core')

        // Build list of modules to validate from filesystem (not DB status)
        const modulesDir = path.join(getProjectRoot(), 'modules')
        const allDirs = fs.readdirSync(modulesDir).filter(d => {
          const manifestPath = path.join(modulesDir, d, 'manifest.json')
          return fs.existsSync(manifestPath)
        })

        interface ValidateTarget {
          manifest: any
          modulePath: string
        }

        const targets: ValidateTarget[] = []
        for (const dir of allDirs) {
          const manifestPath = path.join(modulesDir, dir, 'manifest.json')
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
          if (code && manifest.code !== code && dir !== code) continue
          targets.push({ manifest, modulePath: path.join(modulesDir, dir) })
        }

        if (targets.length === 0) {
          spinner.fail(code ? `Module "${code}" not found on disk` : 'No modules found')
          process.exit(1)
        }

        // Ensure target modules have their models registered
        // (they may be skipped by loadAll if disabled in DB)
        spinner.text = 'Registering models...'
        for (const target of targets) {
          const entryPoint = target.manifest.entryPoint || './index.ts'
          const entryPath = path.join(target.modulePath, entryPoint)
          if (fs.existsSync(entryPath)) {
            try {
              await import(`${path.resolve(entryPath)}?t=${Date.now()}`)
            } catch {
              // Module may have import errors (missing deps) — continue anyway
            }
          }
        }

        spinner.stop()
        ui.title('Module Validation')

        let totalErrors = 0
        let totalWarnings = 0

        for (const target of targets) {
          const report = await ModuleValidationEngine.validate(
            target.manifest, target.modulePath, {},
          )

          if (report.errors.length === 0 && report.warnings.length === 0) {
            ui.success(`${target.manifest.code} — ${report.itemsChecked} items checked (${report.durationMs}ms)`)
          } else {
            if (report.errors.length > 0) {
              ui.error(`${target.manifest.code} — ${report.errors.length} error(s), ${report.warnings.length} warning(s)`)
              for (const err of report.errors) {
                ui.dim(`  [${err.category}] ${err.path}: ${err.message}`)
              }
            } else {
              ui.warn(`${target.manifest.code} — ${report.warnings.length} warning(s)`)
            }
            for (const warn of report.warnings) {
              ui.dim(`  [${warn.category}] ${warn.path}: ${warn.message}`)
            }
          }

          totalErrors += report.errors.length
          totalWarnings += report.warnings.length
        }

        ui.blank()
        ui.info(`Validated ${targets.length} module(s): ${totalErrors} error(s), ${totalWarnings} warning(s)`)
        ui.blank()

        process.exit(totalErrors > 0 ? 1 : 0)
      } catch (error: any) {
        spinner.fail(`Validation failed: ${error.message}`)
        process.exit(1)
      }
    })
}
