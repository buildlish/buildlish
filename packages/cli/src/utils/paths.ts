import path from 'path'
import fs from 'fs'

let _projectRoot: string | null = null

export function getProjectRoot(): string {
  if (_projectRoot) return _projectRoot

  let dir = process.cwd()
  while (!fs.existsSync(path.join(dir, 'turbo.json'))) {
    const parent = path.dirname(dir)
    if (parent === dir) {
      // Fallback to cwd if turbo.json not found
      _projectRoot = process.cwd()
      return _projectRoot
    }
    dir = parent
  }
  _projectRoot = dir
  return _projectRoot
}

export function getModulesDir(): string {
  return path.join(getProjectRoot(), 'modules')
}

export function getModulePath(moduleName: string): string {
  return path.join(getModulesDir(), moduleName)
}

export function getPackagesDir(): string {
  return path.join(getProjectRoot(), 'packages')
}

export function moduleExists(moduleName: string): boolean {
  return fs.existsSync(getModulePath(moduleName))
}

export function getDockerComposePath(): string {
  return path.join(getProjectRoot(), 'docker-compose.yml')
}
