import { Command } from 'commander'
import { spawn } from 'child_process'
import { getProjectRoot } from '../utils/paths.js'
import { ui } from '../utils/ui.js'

function dockerCompose(args: string[]) {
  const child = spawn('docker', ['compose', ...args], {
    cwd: getProjectRoot(),
    stdio: 'inherit',
    shell: true
  })
  child.on('error', (err) => {
    ui.error(`Docker command failed: ${err.message}`)
    ui.info('Is Docker Desktop running?')
    process.exit(1)
  })
  child.on('exit', (code) => {
    process.exit(code ?? 0)
  })
}

export function registerDockerCommands(program: Command) {
  const docker = program.command('docker').description('Docker infrastructure management')

  docker.command('up')
    .description('Start Docker services')
    .argument('[service]', 'Specific service to start (postgres, redis, minio, mailhog, pgadmin)')
    .action((service?: string) => {
      ui.title(`Starting Docker services${service ? `: ${service}` : ''}...`)
      const args = ['up', '-d']
      if (service) args.push(service)
      dockerCompose(args)
    })

  docker.command('down')
    .description('Stop all Docker services')
    .option('-v, --volumes', 'Remove volumes too')
    .action((opts) => {
      ui.title('Stopping Docker services...')
      const args = ['down']
      if (opts.volumes) args.push('-v')
      dockerCompose(args)
    })

  docker.command('status')
    .alias('ps')
    .description('Show Docker service status')
    .action(() => {
      dockerCompose(['ps'])
    })

  docker.command('logs')
    .description('Stream logs from a Docker service')
    .argument('<service>', 'Service name (postgres, redis, minio, mailhog, pgadmin)')
    .option('-n, --tail <lines>', 'Number of lines to show', '50')
    .action((service: string, opts) => {
      dockerCompose(['logs', '-f', '--tail', opts.tail, service])
    })

  docker.command('restart')
    .description('Restart a Docker service')
    .argument('[service]', 'Service to restart')
    .action((service?: string) => {
      const args = ['restart']
      if (service) args.push(service)
      dockerCompose(args)
    })
}
