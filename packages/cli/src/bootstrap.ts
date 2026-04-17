import path from 'path'
import fs from 'fs'
import dotenv from 'dotenv'
import { getProjectRoot } from './utils/paths.js'

let bootstrapped = false
let _loader: any = null
let _app: any = null

interface BootstrapOptions {
  db?: boolean
  modules?: boolean
  /** If true, tolerate system module load failures (e.g. missing web deps in CLI) */
  tolerant?: boolean
}

export async function bootstrap(options: BootstrapOptions = {}): Promise<void> {
  if (bootstrapped) return

  // Load .env from project root
  const root = getProjectRoot()
  const envPath = path.join(root, '.env')
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath })
  }

  // Import core (triggers config validation + DB pool creation)
  if (options.db || options.modules) {
    const { db } = await import('@buildlish/core')
    // Verify DB connection
    try {
      await db.execute('SELECT 1')
    } catch (error: any) {
      throw new Error(`Database connection failed: ${error.message}`)
    }
  }

  // Load all modules (registers models, creates tables)
  if (options.modules) {
    const { default: express } = await import('express')
    const { ModuleLoader } = await import('@buildlish/core')
    _app = express()
    _loader = ModuleLoader.getInstance({
      modulesPath: path.join(root, 'modules'),
    })

    if (options.tolerant) {
      // In tolerant mode, catch system module failures and continue
      try {
        await _loader.loadAll(_app)
      } catch {
        // System module failed (e.g. web/builder missing deps in CLI context)
        // Models that did load are still available in ModelRegistry
      }
    } else {
      await _loader.loadAll(_app)
    }
  }

  bootstrapped = true
}

export function getLoader() { return _loader }
export function getApp() { return _app }

export async function getDb() {
  const { db } = await import('@buildlish/core')
  return db
}

export async function getModelRegistry() {
  const { ModelRegistry } = await import('@buildlish/core')
  return ModelRegistry
}

export async function getCache() {
  const { cache } = await import('@buildlish/core')
  return cache
}
