import { BaseModule } from '@tedred/module-base'
import { ModelRegistry } from '@tedred/core'
import { ModuleModel } from './models/Module.model'
import { registerRoutes } from './routes'
import type { Express } from '@tedred/core'

export class AppsModule extends BaseModule {
  static async initialize(): Promise<void> {
    await super.initialize()

    ModelRegistry.register('modules', ModuleModel)

    await this.createTables()
    await this.seedData()
  }

  static async createTables(): Promise<void> {
    await ModuleModel.createTable(ModuleModel)
  }

  static async seedData(): Promise<void> {
    await this.seedModules()
  }

  private static async seedModules(): Promise<void> {
    const modules = [
      {
        name: 'Base',
        code: 'base',
        description: 'Core foundation module providing basic models and functionality',
        version: '1.0.0',
        type: 'system',
        status: 'installed',
        isActive: true,
        isSystem: true,
        path: '/modules/base',
        dependencies: [],
        author: 'Tedred ERP',
        category: 'Foundation'
      },
      {
        name: 'Web Interface',
        code: 'web',
        description: 'Web interface module providing React components and UI',
        version: '1.0.0',
        type: 'system',
        status: 'installed',
        isActive: true,
        isSystem: true,
        path: '/modules/web',
        dependencies: ['base'],
        author: 'Tedred ERP',
        category: 'Interface'
      },
      {
        name: 'Apps Manager',
        code: 'apps',
        description: 'Module management system for installing and managing applications',
        version: '1.0.0',
        type: 'system',
        status: 'installed',
        isActive: true,
        isSystem: true,
        path: '/modules/apps',
        dependencies: ['base', 'web'],
        author: 'Tedred ERP',
        category: 'Management'
      }
    ]

    for (const moduleData of modules) {
      try {
        const existingModule = await ModuleModel.findOne({ code: moduleData.code })
        if (!existingModule) {
          await ModuleModel.create(moduleData)
        }
      } catch (error) {
        console.error(`Failed to seed module ${moduleData.code}:`, error)
      }
    }
  }
}

export function initializeAppsModule(app: Express): void {
  registerRoutes(app)
}

export { ModuleModel }