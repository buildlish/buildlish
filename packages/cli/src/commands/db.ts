import { Command } from 'commander'
import ora from 'ora'
import inquirer from 'inquirer'
import { bootstrap, getDb } from '../bootstrap.js'
import { ui } from '../utils/ui.js'

export function registerDbCommands(program: Command) {
  const db = program.command('db').description('Database management commands')

  db.command('migrate')
    .description('Sync database schema (create/update tables)')
    .action(async () => {
      const spinner = ora('Connecting to database...').start()
      try {
        spinner.text = 'Loading modules and syncing schema...'
        await bootstrap({ db: true, modules: true })
        spinner.succeed('Database schema synced successfully')
      } catch (error: any) {
        spinner.fail(`Migration failed: ${error.message}`)
        process.exit(1)
      }
      process.exit(0)
    })

  db.command('seed')
    .description('Run module data seeding')
    .action(async () => {
      const spinner = ora('Loading modules...').start()
      try {
        await bootstrap({ db: true, modules: true })
        spinner.succeed('Database seeded successfully')
      } catch (error: any) {
        spinner.fail(`Seeding failed: ${error.message}`)
        process.exit(1)
      }
      process.exit(0)
    })

  db.command('reset')
    .description('Drop all tables and recreate (DESTRUCTIVE)')
    .action(async () => {
      const { confirm } = await inquirer.prompt([{
        type: 'confirm',
        name: 'confirm',
        message: 'This will DROP ALL TABLES and recreate them. Are you sure?',
        default: false
      }])

      if (!confirm) {
        ui.info('Aborted.')
        return
      }

      const spinner = ora('Resetting database...').start()
      try {
        await bootstrap({ db: true })
        const dbConn = await getDb()

        spinner.text = 'Dropping all tables...'
        await dbConn.execute(`
          DO $$ DECLARE
            r RECORD;
          BEGIN
            FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
              EXECUTE 'DROP TABLE IF EXISTS ' || quote_ident(r.tablename) || ' CASCADE';
            END LOOP;
          END $$
        `)

        spinner.text = 'Dropping all custom types...'
        await dbConn.execute(`
          DO $$ DECLARE
            r RECORD;
          BEGIN
            FOR r IN (SELECT typname FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typtype = 'e') LOOP
              EXECUTE 'DROP TYPE IF EXISTS ' || quote_ident(r.typname) || ' CASCADE';
            END LOOP;
          END $$
        `)

        spinner.text = 'Recreating schema and seeding...'
        await bootstrap({ db: true, modules: true })

        spinner.succeed('Database reset complete')
      } catch (error: any) {
        spinner.fail(`Reset failed: ${error.message}`)
        process.exit(1)
      }
      process.exit(0)
    })

  db.command('status')
    .description('Show database status and table counts')
    .action(async () => {
      const spinner = ora('Connecting to database...').start()
      try {
        await bootstrap({ db: true })
        const dbConn = await getDb()

        spinner.stop()
        ui.title('Database Status')
        ui.label('URL', process.env.DATABASE_URL?.replace(/:[^:@]*@/, ':***@') || 'not set')

        // Test connection
        const version = await dbConn.getOne<{ version: string }>('SELECT version()')
        ui.label('Version', version?.version?.split(',')[0] || 'unknown')

        // Table counts
        const tables = await dbConn.getMany<{ table: string; rows: number }>(`
          SELECT relname as table, n_live_tup as rows
          FROM pg_stat_user_tables
          ORDER BY n_live_tup DESC
        `)

        ui.blank()
        ui.title('Tables')
        const rows = tables.map(r => [r.table, String(r.rows)])
        ui.table(['Table', 'Rows'], rows)
        ui.blank()
        ui.info(`Total: ${tables.length} tables`)

        // Redis status
        try {
          const { cache } = await import('@buildlish/core')
          const healthy = await cache.healthCheck()
          ui.blank()
          ui.label('Redis', healthy ? 'Connected' : 'Disconnected')
        } catch {
          ui.label('Redis', 'Not available')
        }

        ui.blank()
      } catch (error: any) {
        spinner.fail(`Connection failed: ${error.message}`)
        process.exit(1)
      }
      process.exit(0)
    })
}
