import { Command } from 'commander'
import repl from 'repl'
import ora from 'ora'
import { bootstrap, getDb, getModelRegistry, getCache } from '../bootstrap.js'
import { ui } from '../utils/ui.js'

export function registerShellCommand(program: Command) {
  program
    .command('shell')
    .alias('console')
    .description('Interactive REPL with all models loaded')
    .action(async () => {
      const spinner = ora('Bootstrapping environment...').start()
      try {
        await bootstrap({ db: true, modules: true })

        const db = await getDb()
        const ModelRegistry = await getModelRegistry()
        const cache = await getCache()

        spinner.stop()
        ui.title('Buildlish Shell')
        ui.info('All models are available. Use await for async operations.')
        ui.info('Examples:')
        ui.dim('await User.findAll({ limit: 5 })')
        ui.dim('await Company.create({ name: "Test" })')
        ui.dim('ModelRegistry.getAll().keys()')
        ui.dim('await db.execute("SELECT COUNT(*) FROM users")')
        ui.blank()

        const r = repl.start({
          prompt: 'buildlish> ',
          useGlobal: true,
          preview: false
        })

        // Enable top-level await
        r.setupHistory?.('.buildlish_repl_history', () => {})

        // Inject globals
        r.context.db = db
        r.context.cache = cache
        r.context.ModelRegistry = ModelRegistry

        // Inject all models by class name
        const models = ModelRegistry.getAll()
        for (const [tableName, ModelClass] of models) {
          // Register by class name (e.g., User, Company, CrmLead)
          r.context[ModelClass.name] = ModelClass
        }

        r.on('exit', () => {
          ui.info('Goodbye!')
          process.exit(0)
        })
      } catch (error: any) {
        spinner.fail(`Shell startup failed: ${error.message}`)
        process.exit(1)
      }
    })
}
