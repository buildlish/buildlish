import { Command } from 'commander'
import path from 'path'
import fs from 'fs'
import { spawn } from 'child_process'
import { getProjectRoot } from '../utils/paths.js'
import { ui } from '../utils/ui.js'

/**
 * `buildlish mcp …` — one-stop shop for plugging the running gateway
 * into Claude Desktop, Cursor, or any MCP client. The protocol layer
 * lives in `@buildlish/core`; this command just generates the IDE
 * config and shells out to the stdio adapter in services/mcp.
 */
export function registerMcpCommands(program: Command): void {
  const mcp = program
    .command('mcp')
    .description('Manage the Model Context Protocol bridge (Claude Desktop / Cursor / VS Code Copilot)')

  mcp
    .command('config')
    .description('Print a claude_desktop_config.json snippet for the running gateway')
    .option('-u, --url <url>', 'Buildlish gateway base URL', process.env.BUILDLISH_URL || 'http://localhost:3000')
    .option('-t, --token <token>', 'Bearer token (get one via POST /mcp/auth)')
    .option('--stdio', 'Use the stdio adapter (recommended for Claude Desktop) instead of direct HTTP')
    .action((opts) => {
      const url = String(opts.url).replace(/\/+$/, '')
      const token = opts.token || process.env.BUILDLISH_TOKEN

      let snippet: any
      if (opts.stdio) {
        const projectRoot = getProjectRoot()
        const adapter = path.resolve(projectRoot, 'services/mcp/bin/buildlish-mcp.js')
        snippet = {
          mcpServers: {
            buildlish: {
              command: 'node',
              args: [adapter],
              env: {
                BUILDLISH_URL: url,
                ...(token ? { BUILDLISH_TOKEN: token } : {}),
              },
            },
          },
        }
      } else {
        snippet = {
          mcpServers: {
            buildlish: {
              url: `${url}/mcp`,
              ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
            },
          },
        }
      }

      ui.title('Claude Desktop config')
      console.log(JSON.stringify(snippet, null, 2))
      console.log()
      console.log('Paste this into:')
      console.log('  macOS  ~/Library/Application Support/Claude/claude_desktop_config.json')
      console.log('  Win    %APPDATA%/Claude/claude_desktop_config.json')
      console.log('  Linux  ~/.config/Claude/claude_desktop_config.json')
      if (!token) {
        console.log()
        console.log('No token provided — works only if the gateway has requireAuth=false.')
        console.log('To get one: curl -X POST ' + url + '/mcp/auth -H "Content-Type: application/json" \\')
        console.log('  -d \'{"username":"<you>","password":"<pw>"}\'')
      }
    })

  mcp
    .command('stdio')
    .description('Run the stdio adapter (used by MCP clients that spawn a child process)')
    .option('-u, --url <url>', 'Buildlish gateway base URL', process.env.BUILDLISH_URL || 'http://localhost:3000')
    .option('-t, --token <token>', 'Bearer token')
    .action((opts) => {
      const projectRoot = getProjectRoot()
      const adapter = path.resolve(projectRoot, 'services/mcp/bin/buildlish-mcp.js')
      if (!fs.existsSync(adapter)) {
        ui.error(`stdio adapter not found at ${adapter}`)
        process.exit(1)
      }
      const child = spawn(process.execPath, [adapter], {
        stdio: 'inherit',
        env: {
          ...process.env,
          BUILDLISH_URL: String(opts.url),
          ...(opts.token ? { BUILDLISH_TOKEN: String(opts.token) } : {}),
        },
      })
      child.on('exit', (code) => process.exit(code ?? 0))
    })

  mcp
    .command('info')
    .description('Hit GET /mcp/info on the running gateway and print its capabilities')
    .option('-u, --url <url>', 'Buildlish gateway base URL', process.env.BUILDLISH_URL || 'http://localhost:3000')
    .action(async (opts) => {
      const url = String(opts.url).replace(/\/+$/, '') + '/mcp/info'
      try {
        const res = await fetch(url)
        const body = await res.text()
        console.log(body)
      } catch (err: any) {
        ui.error(`Cannot reach ${url}: ${err.message}`)
        process.exit(1)
      }
    })
}
