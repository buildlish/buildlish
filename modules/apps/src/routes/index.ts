import type { Express, Request, Response } from 'express'
import { ModuleModel } from '@buildlish/module-base'
import type { ModuleInterface } from '@buildlish/module-base'
import { ModuleLoader } from '@buildlish/core'
import * as fs from 'fs'
import * as path from 'path'

export function registerRoutes(app: Express): void {
  // Get all modules
  app.get('/api/modules', async (req: Request, res: Response) => {
    try {
      const modules = await ModuleModel.findAll({
        orderBy: { name: 'asc' }
      })
      res.json({ success: true, data: modules })
    } catch (error) {
      console.error('Error fetching modules:', error)
      res.status(500).json({ success: false, error: 'Failed to fetch modules' })
    }
  })

  // Discover modules from filesystem
  app.get('/api/modules/discover', async (req: Request, res: Response) => {
    try {
      const discoveredModules = await discoverModules()
      res.json({ success: true, data: discoveredModules })
    } catch (error) {
      console.error('Error discovering modules:', error)
      res.status(500).json({ success: false, error: 'Failed to discover modules' })
    }
  })

  // Reload all modules — discover new ones, upgrade existing ones
  app.post('/api/modules/reload', async (req: Request, res: Response) => {
    try {
      const loader = ModuleLoader.getInstance()
      if (!loader) {
        return res.status(500).json({ success: false, error: 'ModuleLoader not initialized' })
      }

      const result = await loader.reloadModules()
      res.json({
        success: true,
        message: `Reload complete: ${result.installed.length} installed, ${result.upgraded.length} upgraded, ${result.failed.length} failed`,
        data: result
      })
    } catch (error) {
      console.error('Error reloading modules:', error)
      res.status(500).json({ success: false, error: 'Failed to reload modules' })
    }
  })

  // Install a module
  app.post('/api/modules/:code/install', async (req: Request, res: Response) => {
    try {
      const { code } = req.params
      const loader = ModuleLoader.getInstance()

      if (!loader) {
        return res.status(500).json({ success: false, error: 'ModuleLoader not initialized' })
      }

      const result = await loader.installModule(code)

      if (!result.success) {
        return res.status(400).json({ success: false, error: result.message })
      }

      res.json({ success: true, message: result.message })
    } catch (error) {
      console.error('Error installing module:', error)
      res.status(500).json({ success: false, error: 'Failed to install module' })
    }
  })

  // Enable/disable a module
  app.patch('/api/modules/:code/toggle', async (req: Request, res: Response) => {
    try {
      const { code } = req.params
      const module = await ModuleModel.findOne<ModuleInterface>({ code })

      if (!module) {
        return res.status(404).json({ success: false, error: 'Module not found' })
      }

      if (module.isSystem) {
        return res.status(400).json({ success: false, error: 'Cannot disable system modules' })
      }

      await ModuleModel.update(module.id!, {
        isActive: !module.isActive,
        status: !module.isActive ? 'installed' : 'disabled'
      })

      res.json({ success: true, message: `Module ${!module.isActive ? 'enabled' : 'disabled'} successfully` })
    } catch (error) {
      console.error('Error toggling module:', error)
      res.status(500).json({ success: false, error: 'Failed to toggle module' })
    }
  })

  // Uninstall a module — full cleanup: drop tables, remove data, deregister models
  app.post('/api/modules/:code/uninstall', async (req: Request, res: Response) => {
    try {
      const { code } = req.params
      const module = await ModuleModel.findOne<ModuleInterface>({ code })

      if (!module) {
        return res.status(404).json({ success: false, error: 'Module not found' })
      }

      if (module.isSystem) {
        return res.status(400).json({ success: false, error: 'Cannot uninstall system modules' })
      }

      // `missing` modules are eligible — the loader uses persisted
      // `installedTables` to tear down even when the code is gone.
      if (module.status !== 'installed' && module.status !== 'disabled' && module.status !== 'missing') {
        return res.status(400).json({ success: false, error: 'Module is not installed' })
      }

      const loader = ModuleLoader.getInstance()
      if (!loader) {
        return res.status(500).json({ success: false, error: 'ModuleLoader not initialized' })
      }

      // Allow opting out of the data backup with ?backup=false (rare —
      // useful only for known-empty or test modules).
      const backup = req.query.backup !== 'false'
      const result = await loader.uninstallModule(code, { backup })

      if (!result.success) {
        return res.status(400).json({ success: false, error: result.message })
      }

      res.json({
        success: true,
        message: result.message,
        backup: result.backup
          ? {
              path: result.backup.backupDir,
              tables: result.backup.manifest.tables.map((t) => ({
                table: t.table, rowCount: t.rowCount, bytes: t.bytes,
              })),
              skipped: result.backup.skippedTables,
            }
          : null,
      })
    } catch (error) {
      console.error('Error uninstalling module:', error)
      res.status(500).json({ success: false, error: 'Failed to uninstall module' })
    }
  })

  // List backups for a module (or all modules when code is omitted).
  app.get('/api/modules/backups', async (req: Request, res: Response) => {
    try {
      const loader = ModuleLoader.getInstance()
      if (!loader) {
        return res.status(500).json({ success: false, error: 'ModuleLoader not initialized' })
      }
      const code = typeof req.query.code === 'string' ? req.query.code : undefined
      res.json({ success: true, backups: loader.listBackups(code) })
    } catch (error) {
      console.error('Error listing backups:', error)
      res.status(500).json({ success: false, error: 'Failed to list backups' })
    }
  })

  // Restore a module from a backup directory (POST body: { backupDir, createTables? })
  app.post('/api/modules/:code/restore', async (req: Request, res: Response) => {
    try {
      const loader = ModuleLoader.getInstance()
      if (!loader) {
        return res.status(500).json({ success: false, error: 'ModuleLoader not initialized' })
      }

      const { backupDir, createTables } = req.body || {}
      if (!backupDir || typeof backupDir !== 'string') {
        return res.status(400).json({ success: false, error: 'backupDir is required' })
      }

      const result = await loader.restoreModule(backupDir, {
        createTables: createTables !== false,
      })

      if (!result.success) {
        return res.status(400).json({ success: false, error: result.message })
      }
      res.json({ success: true, message: result.message, rowsInserted: result.rowsInserted })
    } catch (error) {
      console.error('Error restoring module:', error)
      res.status(500).json({ success: false, error: 'Failed to restore module' })
    }
  })

  // Upgrade a module
  app.post('/api/modules/:code/upgrade', async (req: Request, res: Response) => {
    try {
      const { code } = req.params
      const loader = ModuleLoader.getInstance()

      if (!loader) {
        return res.status(500).json({ success: false, error: 'ModuleLoader not initialized' })
      }

      const result = await loader.upgradeModule(code)

      if (!result.success) {
        return res.status(400).json({ success: false, error: result.message })
      }

      res.json({ success: true, message: result.message })
    } catch (error) {
      console.error('Error upgrading module:', error)
      res.status(500).json({ success: false, error: 'Failed to upgrade module' })
    }
  })

  // Get module details
  app.get('/api/modules/:code', async (req: Request, res: Response) => {
    try {
      const { code } = req.params
      const module = await ModuleModel.findOne({ code })

      if (!module) {
        return res.status(404).json({ success: false, error: 'Module not found' })
      }

      res.json({ success: true, data: module })
    } catch (error) {
      console.error('Error fetching module:', error)
      res.status(500).json({ success: false, error: 'Failed to fetch module' })
    }
  })
}

async function discoverModules(): Promise<any[]> {
  const discovered: any[] = []
  const projectRoot = process.cwd()

  // Check modules directory
  const modulesPath = path.join(projectRoot, 'modules')
  if (fs.existsSync(modulesPath)) {
    const moduleDirectories = fs.readdirSync(modulesPath, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name)

    for (const moduleName of moduleDirectories) {
      const modulePath = path.join(modulesPath, moduleName)
      const packageJsonPath = path.join(modulePath, 'package.json')

      if (fs.existsSync(packageJsonPath)) {
        try {
          const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
          discovered.push({
            name: packageJson.description || moduleName,
            code: moduleName,
            description: packageJson.description,
            version: packageJson.version || '1.0.0',
            type: 'application',
            status: 'available',
            isActive: false,
            isSystem: ['base', 'web', 'apps'].includes(moduleName),
            path: `/modules/${moduleName}`,
            dependencies: [],
            author: packageJson.author || 'Unknown',
            category: 'Application'
          })
        } catch (error) {
          console.error(`Error reading package.json for module ${moduleName}:`, error)
        }
      }
    }
  }

  // Check addons directory
  const addonsPath = path.join(projectRoot, 'addons')
  if (fs.existsSync(addonsPath)) {
    const addonDirectories = fs.readdirSync(addonsPath, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name)

    for (const addonName of addonDirectories) {
      const addonPath = path.join(addonsPath, addonName)
      const packageJsonPath = path.join(addonPath, 'package.json')

      if (fs.existsSync(packageJsonPath)) {
        try {
          const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
          discovered.push({
            name: packageJson.description || addonName,
            code: addonName,
            description: packageJson.description,
            version: packageJson.version || '1.0.0',
            type: 'addon',
            status: 'available',
            isActive: false,
            isSystem: false,
            path: `/addons/${addonName}`,
            dependencies: [],
            author: packageJson.author || 'Unknown',
            category: 'Addon'
          })
        } catch (error) {
          console.error(`Error reading package.json for addon ${addonName}:`, error)
        }
      }
    }
  }

  return discovered
}
