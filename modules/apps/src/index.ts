import { ModuleModel } from '@buildlish/module-base'
import { registerRoutes } from './routes'
import type { Express } from '@buildlish/core'

export class AppsModule {
  static async initialize(): Promise<void> {
    // ModuleModel is now registered by the base module
    // Just seed initial module data
    await this.seedData()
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
        author: 'Buildlish',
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
        author: 'Buildlish',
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
        author: 'Buildlish',
        category: 'Management'
      }
    ]

    for (const moduleData of modules) {
      try {
        const existingModule = await ModuleModel.findOne({ code: moduleData.code })
        if (!existingModule) {
          await ModuleModel.create(moduleData)
        }
      } catch (error: any) {
        // Duplicate key — module already seeded (e.g. tenant_id mismatch on old rows)
        if (error.code === '23505') continue
        console.error(`Failed to seed module ${moduleData.code}:`, error)
      }
    }
  }
}

export function initializeAppsModule(app: Express): void {
  registerRoutes(app)
}

// Re-export from base for backwards compatibility
export { ModuleModel } from '@buildlish/module-base'
