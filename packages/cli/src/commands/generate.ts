import { Command } from 'commander'
import inquirer from 'inquirer'
import ora from 'ora'
import fs from 'fs'
import path from 'path'
import { getModulePath, getModulesDir, moduleExists } from '../utils/paths.js'
import { ui } from '../utils/ui.js'
import {
  manifestTemplate,
  moduleIndexTemplate,
  modelsIndexTemplate,
  viewsIndexTemplate,
  i18nTemplate,
  modulePackageJsonTemplate,
  moduleTsconfigTemplate
} from '../templates/module.js'
import { modelTemplate, FIELD_TYPES } from '../templates/model.js'
import { viewTemplate, generateFieldsFromSchema } from '../templates/view.js'

function toPascalCase(str: string): string {
  return str.split(/[-_]/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('')
}

function toSnakeCase(str: string): string {
  return str.replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, '')
}

export function registerGenerateCommands(program: Command) {
  const gen = program.command('generate').alias('g').description('Generate modules, models, and views')

  // buildlish generate module <name>
  gen.command('module')
    .description('Scaffold a new module with full structure')
    .argument('<name>', 'Module name (lowercase, e.g., inventory)')
    .action(async (name: string) => {
      const code = name.toLowerCase().replace(/[^a-z0-9_]/g, '_')

      if (moduleExists(code)) {
        ui.error(`Module "${code}" already exists at ${getModulePath(code)}`)
        process.exit(1)
      }

      const answers = await inquirer.prompt([
        { type: 'input', name: 'displayName', message: 'Display name:', default: toPascalCase(code) },
        {
          type: 'list', name: 'category', message: 'Category:',
          choices: ['Sales', 'Operations', 'Finance', 'HR', 'Tools', 'Communication', 'Other']
        }
      ])

      const spinner = ora('Creating module...').start()
      try {
        const modulePath = getModulePath(code)

        // Create directories
        const dirs = ['models', 'views', 'data', 'i18n']
        for (const dir of dirs) {
          fs.mkdirSync(path.join(modulePath, dir), { recursive: true })
        }

        // Write files
        const files: [string, string][] = [
          ['manifest.json', manifestTemplate(code, answers.displayName, answers.category)],
          ['index.ts', moduleIndexTemplate(code)],
          ['models/index.ts', modelsIndexTemplate(code)],
          ['views/index.ts', viewsIndexTemplate()],
          ['i18n/en_US.ts', i18nTemplate(code, 'en_US')],
          ['i18n/ar_SA.ts', i18nTemplate(code, 'ar_SA')],
          ['package.json', modulePackageJsonTemplate(code)],
          ['tsconfig.json', moduleTsconfigTemplate()],
        ]

        for (const [filePath, content] of files) {
          fs.writeFileSync(path.join(modulePath, filePath), content)
        }

        // Create empty .gitkeep in data dir
        fs.writeFileSync(path.join(modulePath, 'data', '.gitkeep'), '')

        spinner.succeed(`Module "${code}" created at ${modulePath}`)
        ui.blank()
        ui.info('Files created:')
        for (const [filePath] of files) {
          ui.dim(`modules/${code}/${filePath}`)
        }
        ui.blank()
        ui.info('Next steps:')
        ui.dim(`1. Run: pnpm install`)
        ui.dim(`2. Create models: pnpm buildlish generate model ${code} <ModelName>`)
        ui.dim(`3. Create views:  pnpm buildlish generate view ${code} <ModelName>`)
        ui.dim(`4. Restart the dev server`)
        ui.blank()
      } catch (error: any) {
        spinner.fail(`Failed to create module: ${error.message}`)
        process.exit(1)
      }
    })

  // buildlish generate model <module> <ModelName>
  gen.command('model')
    .description('Create a new model in a module')
    .argument('<module>', 'Module name (e.g., crm)')
    .argument('<name>', 'Model name in PascalCase (e.g., Invoice)')
    .option('-i, --interactive', 'Interactively define fields')
    .action(async (moduleName: string, modelName: string, opts) => {
      if (!moduleExists(moduleName)) {
        ui.error(`Module "${moduleName}" not found`)
        process.exit(1)
      }

      const className = modelName.includes(toPascalCase(moduleName))
        ? modelName
        : `${toPascalCase(moduleName)}${modelName}`

      const tableName = `${moduleName}_${toSnakeCase(modelName).replace(new RegExp(`^${moduleName}_`), '')}s`

      const modelFile = path.join(getModulePath(moduleName), 'models', `${className}.model.ts`)
      if (fs.existsSync(modelFile)) {
        ui.error(`Model file already exists: ${modelFile}`)
        process.exit(1)
      }

      let fields: { name: string; type: string; required?: boolean; unique?: boolean; reference?: { table: string; field: string } }[] = [
        { name: 'name', type: 'string', required: true }
      ]

      if (opts.interactive) {
        fields = []
        let addMore = true
        while (addMore) {
          const field = await inquirer.prompt([
            { type: 'input', name: 'name', message: 'Field name:', validate: (v: string) => v.length > 0 || 'Required' },
            { type: 'list', name: 'type', message: 'Field type:', choices: FIELD_TYPES },
            { type: 'confirm', name: 'required', message: 'Required?', default: false },
            { type: 'confirm', name: 'addMore', message: 'Add another field?', default: true }
          ])
          fields.push({ name: field.name, type: field.type, required: field.required })
          addMore = field.addMore
        }
      }

      const spinner = ora('Creating model...').start()
      try {
        fs.writeFileSync(modelFile, modelTemplate(moduleName, className, tableName, fields))

        // Update models/index.ts to include the new model
        const modelsIndexPath = path.join(getModulePath(moduleName), 'models', 'index.ts')
        if (fs.existsSync(modelsIndexPath)) {
          let indexContent = fs.readFileSync(modelsIndexPath, 'utf-8')

          // Add export
          const exportLine = `export { ${className} } from './${className}.model'\n`
          if (!indexContent.includes(exportLine.trim())) {
            // Insert before the register function
            const registerIdx = indexContent.indexOf('export const register')
            if (registerIdx > 0) {
              indexContent = indexContent.slice(0, registerIdx) + exportLine + '\n' + indexContent.slice(registerIdx)
            } else {
              indexContent = exportLine + indexContent
            }
          }

          // Add to models array inside register function
          const arrayMatch = indexContent.match(/const models[^=]*=\s*\[([\s\S]*?)\]/)
          if (arrayMatch) {
            const currentArray = arrayMatch[1]
            if (!currentArray.includes(className)) {
              // Add import for registration
              const importLine = `import { ${className} } from './${className}.model'\n`
              if (!indexContent.includes(`import { ${className} }`)) {
                indexContent = importLine + indexContent
              }
              const newArray = currentArray.trimEnd() + (currentArray.trim() ? ',\n    ' : '\n    ') + className + ',\n  '
              indexContent = indexContent.replace(arrayMatch[0], `const models: any[] = [${newArray}]`)
            }
          }

          fs.writeFileSync(modelsIndexPath, indexContent)
        }

        spinner.succeed(`Model "${className}" created`)
        ui.dim(`  ${modelFile}`)
        ui.blank()
        ui.info('Next: Generate views with:')
        ui.dim(`  pnpm buildlish generate view ${moduleName} ${modelName}`)
        ui.blank()
      } catch (error: any) {
        spinner.fail(`Failed to create model: ${error.message}`)
        process.exit(1)
      }
    })

  // buildlish generate view <module> <ModelName>
  gen.command('view')
    .description('Generate list + form views for a model')
    .argument('<module>', 'Module name (e.g., crm)')
    .argument('<name>', 'Model name in PascalCase (e.g., Invoice)')
    .action(async (moduleName: string, modelName: string) => {
      if (!moduleExists(moduleName)) {
        ui.error(`Module "${moduleName}" not found`)
        process.exit(1)
      }

      const className = modelName.includes(toPascalCase(moduleName))
        ? modelName
        : `${toPascalCase(moduleName)}${modelName}`

      const viewPrefix = modelName.toLowerCase().replace(new RegExp(`^${moduleName}`), '')
        ? `${moduleName}${modelName.toLowerCase()}` : modelName.toLowerCase()

      const cleanPrefix = modelName.toLowerCase()
      const viewFile = path.join(getModulePath(moduleName), 'views', `${cleanPrefix}.views.ts`)

      if (fs.existsSync(viewFile)) {
        ui.error(`View file already exists: ${viewFile}`)
        process.exit(1)
      }

      const spinner = ora('Generating views...').start()
      try {
        // Try to read model schema
        let fields: { name: string; type: string; label: string }[] = []
        const modelFile = path.join(getModulePath(moduleName), 'models', `${className}.model.ts`)
        if (fs.existsSync(modelFile)) {
          const content = fs.readFileSync(modelFile, 'utf-8')
          // Simple regex parsing of schema fields
          const schemaMatch = content.match(/static schema\s*=\s*\{([\s\S]*?)\n\s*\}/)
          if (schemaMatch) {
            const fieldRegex = /(\w+):\s*\{([^}]+)\}/g
            let match
            const skipFields = ['id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy', 'companyId']
            while ((match = fieldRegex.exec(schemaMatch[1])) !== null) {
              const fieldName = match[1]
              if (skipFields.includes(fieldName)) continue
              const fieldDef = match[2]
              const typeMatch = fieldDef.match(/type:\s*'(\w+)'/)
              const type = typeMatch ? typeMatch[1] : 'string'
              const hasRef = fieldDef.includes('reference:')
              const label = fieldName
                .replace(/([A-Z])/g, ' $1')
                .replace(/[_-]/g, ' ')
                .replace(/^\w/, c => c.toUpperCase())
                .trim()
              fields.push({ name: fieldName, type: hasRef ? 'many2one' : type, label })
            }
          }
        }

        if (fields.length === 0) {
          fields = [
            { name: 'name', type: 'string', label: 'Name' },
            { name: 'status', type: 'enum', label: 'Status' }
          ]
        }

        fs.writeFileSync(viewFile, viewTemplate(className, cleanPrefix, fields))

        // Update views/index.ts
        const viewsIndexPath = path.join(getModulePath(moduleName), 'views', 'index.ts')
        if (fs.existsSync(viewsIndexPath)) {
          let indexContent = fs.readFileSync(viewsIndexPath, 'utf-8')
          const exportLine = `export { ${cleanPrefix}Views } from './${cleanPrefix}.views'\n`
          if (!indexContent.includes(exportLine.trim())) {
            indexContent = exportLine + indexContent
          }
          // Add to allViews array
          if (indexContent.includes('allViews') && !indexContent.includes(`...${cleanPrefix}Views`)) {
            indexContent = indexContent.replace(
              /export const allViews[^=]*=\s*\[([\s\S]*?)\]/,
              (match, inner) => {
                const newInner = inner.trimEnd() + (inner.trim() ? ',\n  ' : '\n  ') + `...${cleanPrefix}Views,\n`
                return `export const allViews: any[] = [${newInner}]`
              }
            )
          }
          fs.writeFileSync(viewsIndexPath, indexContent)
        }

        spinner.succeed(`Views generated for "${className}"`)
        ui.dim(`  ${viewFile}`)
        ui.blank()
      } catch (error: any) {
        spinner.fail(`Failed to generate views: ${error.message}`)
        process.exit(1)
      }
    })
}
