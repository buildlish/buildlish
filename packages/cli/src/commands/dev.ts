import { Command } from 'commander'
import { spawn } from 'child_process'
import { getProjectRoot } from '../utils/paths.js'
import { ui } from '../utils/ui.js'

function run(cmd: string, args: string[]) {
  const child = spawn(cmd, args, {
    cwd: getProjectRoot(),
    stdio: 'inherit',
    shell: true
  })
  child.on('error', (err) => {
    ui.error(`Failed to start: ${err.message}`)
    process.exit(1)
  })
  child.on('exit', (code) => {
    process.exit(code ?? 0)
  })
}

export function registerDevCommands(program: Command) {
  program
    .command('dev')
    .description('Start development server')
    .option('--mobile', 'Include mobile module')
    .option('--website', 'Include website module')
    .option('--all', 'Include all modules')
    .action((opts) => {
      ui.title('Starting development server...')
      const filters: string[] = []
      if (!opts.all) {
        if (!opts.mobile) filters.push('--filter=!@buildlish/module-mobile')
        if (!opts.website) filters.push('--filter=!@buildlish/module-website')
      }
      run('pnpm', ['turbo', 'dev', ...filters])
    })

  program
    .command('start')
    .description('Start production server')
    .action(() => {
      ui.title('Starting production server...')
      run('pnpm', ['turbo', 'start'])
    })

  program
    .command('build')
    .description('Build all packages')
    .action(() => {
      ui.title('Building all packages...')
      run('pnpm', ['turbo', 'build'])
    })
}
