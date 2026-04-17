import { Command } from 'commander'
import { spawn } from 'child_process'
import ora from 'ora'
import path from 'path'
import fs from 'fs'
import { getProjectRoot, getModulesDir } from '../utils/paths.js'
import { ui } from '../utils/ui.js'

export function registerServiceCommands(program: Command) {
  const service = program.command('service').description('Microservice management')

  service.command('list')
    .alias('ls')
    .description('List all modules with standalone service support')
    .action(async () => {
      const modulesDir = getModulesDir()
      const dirs = fs.readdirSync(modulesDir)

      ui.title('Available Services')
      const rows: string[][] = []

      for (const dir of dirs) {
        const standalonePath = path.join(modulesDir, dir, 'standalone.ts')
        const mainPyPath = path.join(modulesDir, dir, 'main.py')
        const manifestPath = path.join(modulesDir, dir, 'manifest.json')

        if (fs.existsSync(standalonePath) || fs.existsSync(mainPyPath)) {
          let name = dir
          try {
            const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
            name = manifest.name || dir
          } catch { /* ignore */ }

          const runtime = fs.existsSync(mainPyPath) ? 'Python' : 'TypeScript'
          const entry = fs.existsSync(mainPyPath) ? 'main.py' : 'standalone.ts'
          rows.push([dir, name, runtime, entry])
        }
      }

      if (rows.length === 0) {
        ui.info('No standalone services found.')
      } else {
        ui.table(['Module', 'Name', 'Runtime', 'Entry'], rows)
      }
      ui.blank()
    })

  service.command('start')
    .description('Start a standalone microservice')
    .argument('<name>', 'Module name')
    .option('-p, --port <port>', 'Port number')
    .action((name: string, opts) => {
      const modulePath = path.join(getModulesDir(), name)

      if (!fs.existsSync(modulePath)) {
        ui.error(`Module "${name}" not found`)
        process.exit(1)
      }

      const mainPyPath = path.join(modulePath, 'main.py')
      const standalonePath = path.join(modulePath, 'standalone.ts')

      if (fs.existsSync(mainPyPath)) {
        ui.title(`Starting Python service: ${name}`)
        const args = ['uvicorn', `main:app`, '--reload']
        if (opts.port) args.push('--port', opts.port)
        const child = spawn('python', ['-m', ...args], {
          cwd: modulePath,
          stdio: 'inherit',
          shell: true
        })
        child.on('exit', (code) => process.exit(code ?? 0))
      } else if (fs.existsSync(standalonePath)) {
        ui.title(`Starting TypeScript service: ${name}`)
        const env = { ...process.env }
        if (opts.port) env.PORT = opts.port
        const child = spawn('npx', ['tsx', standalonePath], {
          cwd: getProjectRoot(),
          stdio: 'inherit',
          shell: true,
          env
        })
        child.on('exit', (code) => process.exit(code ?? 0))
      } else {
        ui.error(`No standalone entry found for module "${name}"`)
        ui.info('Expected: standalone.ts or main.py')
        process.exit(1)
      }
    })

  service.command('run')
    .description('Run ANY module as a standalone microservice (no standalone.ts required)')
    .argument('<name>', 'Module name (e.g., crm, sales, hr)')
    .option('-p, --port <port>', 'Port number', '8080')
    .option('-g, --gateway <url>', 'Gateway URL', process.env.GATEWAY_URL || 'http://localhost:3002')
    .action(async (name: string, opts) => {
      const modulePath = path.join(getModulesDir(), name)

      if (!fs.existsSync(modulePath)) {
        ui.error(`Module "${name}" not found at ${modulePath}`)
        process.exit(1)
      }

      // If module already has standalone.ts, delegate to service start
      const standalonePath = path.join(modulePath, 'standalone.ts')
      if (fs.existsSync(standalonePath)) {
        ui.info(`Module "${name}" has standalone.ts — using it directly`)
        const env = { ...process.env, PORT: opts.port, GATEWAY_URL: opts.gateway }
        const child = spawn('npx', ['tsx', standalonePath], {
          cwd: getProjectRoot(),
          stdio: 'inherit',
          shell: true,
          env
        })
        child.on('exit', (code) => process.exit(code ?? 0))
        return
      }

      // Generic standalone: generate a temporary entry script
      ui.title(`Starting generic standalone service: ${name} on port ${opts.port}`)

      const runScript = `
import path from 'path'
import { fileURLToPath } from 'url'
import { createStandaloneService, ModelRegistry } from '@buildlish/core'
import fs from 'fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const modulePath = path.resolve(__dirname, 'modules/${name}')
const manifestPath = path.join(modulePath, 'manifest.json')

if (!fs.existsSync(manifestPath)) {
  console.error('manifest.json not found at', manifestPath)
  process.exit(1)
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))

// Snapshot models before import
const modelsBefore = new Set(ModelRegistry.list())

// Import module entry point to register models
const entryPoint = manifest.entryPoint || './index.ts'
const entryPath = path.join(modulePath, entryPoint)
if (fs.existsSync(entryPath)) {
  await import(entryPath)
}

// Discover new models
const modelsAfter = ModelRegistry.list()
const newModels = modelsAfter.filter(m => !modelsBefore.has(m))
const modelClasses = newModels.map(m => ModelRegistry.get(m)).filter(Boolean)

if (modelClasses.length === 0) {
  console.error('No models found for module "${name}". Check module entry point.')
  process.exit(1)
}

console.log('Discovered models:', newModels.join(', '))

// Auto-load views
let views = []
const viewsPath = path.join(modulePath, 'views', 'index.ts')
if (fs.existsSync(viewsPath)) {
  try {
    const viewModule = await import(viewsPath)
    views = viewModule.allViews || viewModule.default?.allViews || viewModule.views || viewModule.default || []
    if (!Array.isArray(views)) views = []
  } catch {}
}

// Auto-load menus
let menus = []
const menusPath = path.join(modulePath, 'menus', 'index.ts')
if (fs.existsSync(menusPath)) {
  try {
    const menuModule = await import(menusPath)
    menus = menuModule.menus || menuModule.allMenus || menuModule.default?.menus || menuModule.default?.allMenus || []
    if (Array.isArray(menuModule.default)) menus = menuModule.default
    if (!Array.isArray(menus)) menus = []
  } catch {}
}

await createStandaloneService({
  manifest: manifestPath,
  models: modelClasses,
  port: ${opts.port},
  gatewayUrl: '${opts.gateway}',
  internalSecret: process.env.INTERNAL_SECRET,
  views,
  menus,
})
`
      // Write temp script and run it
      const tmpDir = path.join(getProjectRoot(), '.cache')
      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true })
      const tmpFile = path.join(tmpDir, `standalone-${name}.ts`)
      fs.writeFileSync(tmpFile, runScript)

      const env = { ...process.env, PORT: opts.port, GATEWAY_URL: opts.gateway }
      const child = spawn('npx', ['tsx', tmpFile], {
        cwd: getProjectRoot(),
        stdio: 'inherit',
        shell: true,
        env
      })
      child.on('exit', (code) => {
        // Clean up temp file
        try { fs.unlinkSync(tmpFile) } catch {}
        process.exit(code ?? 0)
      })
    })

  service.command('register')
    .description('Register an external service with the gateway')
    .argument('<url>', 'Service URL (e.g., http://localhost:8001)')
    .action(async (url: string) => {
      const spinner = ora(`Registering service at ${url}...`).start()
      try {
        const response = await fetch(`${url}/manifest`)
        if (!response.ok) throw new Error(`Failed to fetch manifest from ${url}/manifest`)
        const manifest = await response.json()

        const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3000'
        const registerRes = await fetch(`${gatewayUrl}/internal/services/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url, manifest })
        })

        if (!registerRes.ok) throw new Error(`Gateway registration failed: ${registerRes.statusText}`)
        spinner.succeed(`Service "${manifest.name || manifest.code}" registered`)
      } catch (error: any) {
        spinner.fail(`Registration failed: ${error.message}`)
        process.exit(1)
      }
    })

  service.command('health')
    .description('Check health of all known services')
    .action(async () => {
      const modulesDir = getModulesDir()
      const dirs = fs.readdirSync(modulesDir)

      ui.title('Service Health Check')
      const rows: string[][] = []

      // Check gateway
      try {
        const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3000'
        const res = await fetch(`${gatewayUrl}/health`, { signal: AbortSignal.timeout(3000) })
        rows.push(['gateway', gatewayUrl, res.ok ? 'healthy' : 'unhealthy'])
      } catch {
        rows.push(['gateway', process.env.GATEWAY_URL || 'http://localhost:3000', 'unreachable'])
      }

      // Check standalone services with common ports
      const ports = [8001, 8002, 8003, 8004, 8005]
      for (const port of ports) {
        try {
          const res = await fetch(`http://localhost:${port}/health`, { signal: AbortSignal.timeout(1000) })
          if (res.ok) {
            const data = await res.json().catch(() => ({})) as any
            rows.push([data.service || `port-${port}`, `http://localhost:${port}`, 'healthy'])
          }
        } catch { /* not running */ }
      }

      ui.table(['Service', 'URL', 'Status'], rows)
      ui.blank()
    })
}
