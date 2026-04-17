export function manifestTemplate(code: string, name: string, category: string): string {
  return JSON.stringify({
    name,
    code,
    version: '1.0.0',
    description: `${name} module for Buildlish`,
    author: 'Buildlish',
    category,
    system: false,
    moduleClass: `${toPascalCase(code)}Module`,
    entryPoint: './index.ts',
    dependencies: [],
    app: {
      icon: 'box',
      color: '#6366f1',
      sequence: 50,
      category,
      description: `${name} module`
    },
    menus: [],
    data: []
  }, null, 2) + '\n'
}

export function moduleIndexTemplate(code: string): string {
  const className = `${toPascalCase(code)}Module`
  return `import { logger, Express } from '@buildlish/core'

// Export all models
export * from './models'

// Module initialization
export class ${className} {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing ${toPascalCase(code)} module...')

      const { register${toPascalCase(code)}Models } = await import('./models/index.js')
      await register${toPascalCase(code)}Models()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('${toPascalCase(code)} module initialized successfully')
    } catch (error) {
      logger.error('Failed to initialize ${toPascalCase(code)} module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating ${toPascalCase(code)} module APIs...')
      const { ApiRouter } = await import('@buildlish/core')

      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true
      })

      this.apisGenerated = true
      logger.info('${toPascalCase(code)} module APIs generated successfully')
    } catch (error) {
      logger.error('Failed to generate ${toPascalCase(code)} module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding ${toPascalCase(code)} module data...')
    // App, menus, views, and data are seeded by ModuleLoader from manifest.json
    logger.info('${toPascalCase(code)} module data seeded successfully')
  }
}
`
}

export function modelsIndexTemplate(code: string): string {
  return `import { ModelRegistry, ViewValidator } from '@buildlish/core'

// Import models here as you create them
// export { Example } from './Example.model'

// Register all models with the registry
export const register${toPascalCase(code)}Models = async (): Promise<void> => {
  const models: any[] = [
    // Add model classes here
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
`
}

export function viewsIndexTemplate(): string {
  return `// Export views here as you create them
// export { exampleViews } from './example.views'

export const allViews: any[] = [
  // Spread view arrays here
]
`
}

export function i18nTemplate(code: string, locale: string): string {
  if (locale === 'ar_SA') {
    return `export default {
  '${code}.module.name': '${toPascalCase(code)}',
}
`
  }
  return `export default {
  '${code}.module.name': '${toPascalCase(code)}',
}
`
}

export function modulePackageJsonTemplate(code: string): string {
  return JSON.stringify({
    name: `@buildlish/module-${code}`,
    version: '1.0.0',
    private: true,
    main: './dist/index.js',
    types: './dist/index.d.ts',
    scripts: {
      build: 'tsc',
      'type-check': 'tsc --noEmit'
    },
    dependencies: {
      '@buildlish/core': 'workspace:*'
    },
    devDependencies: {
      typescript: '^5.3.3'
    }
  }, null, 2) + '\n'
}

export function moduleTsconfigTemplate(): string {
  return JSON.stringify({
    compilerOptions: {
      target: 'ES2022',
      module: 'ESNext',
      moduleResolution: 'bundler',
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
      strict: true,
      outDir: './dist',
      rootDir: '.',
      declaration: true,
      declarationMap: true,
      sourceMap: true,
      skipLibCheck: true,
      experimentalDecorators: true,
      emitDecoratorMetadata: true
    },
    include: ['./**/*.ts'],
    exclude: ['node_modules', 'dist']
  }, null, 2) + '\n'
}

function toPascalCase(str: string): string {
  return str
    .split(/[-_]/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
}
