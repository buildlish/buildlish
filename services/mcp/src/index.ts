#!/usr/bin/env node
/**
 * Buildlish MCP stdio adapter.
 *
 * Claude Desktop, Cursor, and VS Code Copilot all speak the MCP
 * protocol over a child process's stdin/stdout. The Buildlish gateway
 * speaks the same protocol over HTTP at /mcp. This binary bridges the
 * two: it reads JSON-RPC frames from stdin, POSTs them to the gateway,
 * and writes the response back to stdout.
 *
 * It also subscribes to the gateway's GET /mcp SSE stream and forwards
 * server-initiated notifications (e.g. tools/list_changed when a
 * module is installed) back through stdout so the IDE refreshes its
 * tool list without restarting.
 *
 * Config in ~/Library/Application Support/Claude/claude_desktop_config.json:
 *
 *   {
 *     "mcpServers": {
 *       "buildlish": {
 *         "command": "node",
 *         "args": ["/path/to/buildlish/services/mcp/dist/index.js"],
 *         "env": {
 *           "BUILDLISH_URL": "http://localhost:3000",
 *           "BUILDLISH_TOKEN": "<bearer token from POST /mcp/auth>"
 *         }
 *       }
 *     }
 *   }
 *
 * Notes:
 *   - stdout is reserved for protocol traffic. All diagnostics go to
 *     stderr so they show up in the host's MCP log without corrupting
 *     the message stream.
 *   - Auth is optional in dev (requireAuth defaults off) but required
 *     in prod. Without BUILDLISH_TOKEN we just send no Authorization
 *     header and let the gateway decide.
 */

import readline from 'readline'
import http from 'http'
import https from 'https'
import { URL } from 'url'

const BASE_URL = (process.env.BUILDLISH_URL || 'http://localhost:3000').replace(/\/+$/, '')
const TOKEN = process.env.BUILDLISH_TOKEN || process.env.MCP_API_KEY
const MCP_PATH = '/mcp'

function log(...args: unknown[]): void {
  process.stderr.write(`[buildlish-mcp] ${args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}\n`)
}

function authHeaders(): Record<string, string> {
  return TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}
}

/**
 * POST a JSON-RPC frame (or batch) to the gateway and return the
 * parsed response body. A 202 means the message was a notification —
 * resolves to `null` and the caller should drop it.
 */
function postRpc(body: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + MCP_PATH)
    const transport = url.protocol === 'https:' ? https : http
    const req = transport.request(
      {
        method: 'POST',
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname + url.search,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          ...authHeaders(),
        },
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => {
          if (res.statusCode === 202) return resolve(null)
          const text = Buffer.concat(chunks).toString('utf8')
          if (res.statusCode && res.statusCode >= 400) {
            log(`gateway returned ${res.statusCode}: ${text.slice(0, 200)}`)
            // Synthesize a JSON-RPC error so the IDE shows something useful.
            try {
              const parsed = JSON.parse(body)
              const id = Array.isArray(parsed) ? null : parsed.id ?? null
              return resolve(JSON.stringify({
                jsonrpc: '2.0',
                id,
                error: { code: -32000, message: `Buildlish gateway error: ${res.statusCode}`, data: text.slice(0, 500) },
              }))
            } catch {
              return resolve(text || null)
            }
          }
          resolve(text)
        })
      },
    )
    req.on('error', (err) => {
      log(`request failed: ${err.message}`)
      try {
        const parsed = JSON.parse(body)
        const id = Array.isArray(parsed) ? null : parsed.id ?? null
        resolve(JSON.stringify({
          jsonrpc: '2.0',
          id,
          error: { code: -32000, message: `Cannot reach Buildlish at ${BASE_URL}: ${err.message}` },
        }))
      } catch {
        reject(err)
      }
    })
    req.write(body)
    req.end()
  })
}

/**
 * Subscribe to the gateway's SSE stream and forward each notification
 * frame to stdout. Reconnects with exponential backoff up to 30s if
 * the gateway restarts.
 */
function subscribeNotifications(): void {
  let backoff = 500
  // Track the last status we logged so the boot-window 404 storm
  // (gateway still loading modules → MCP router not mounted yet)
  // doesn't drown stderr in identical lines. We log the FIRST 404
  // and then any *status change* — silent retries in between.
  let lastLoggedStatus: number | null = null
  const connect = () => {
    const url = new URL(BASE_URL + MCP_PATH)
    const transport = url.protocol === 'https:' ? https : http
    const req = transport.request(
      {
        method: 'GET',
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname + url.search,
        headers: { Accept: 'text/event-stream', ...authHeaders() },
      },
      (res) => {
        if (res.statusCode !== 200) {
          // 404 during gateway boot is expected — log only on state change.
          // Other non-200s are anomalies and worth a line each time.
          const code = res.statusCode || 0
          if (code === 404) {
            if (lastLoggedStatus !== 404) {
              log(`SSE 404 — gateway not yet exposing /mcp, will retry quietly until it does`)
              lastLoggedStatus = 404
            }
            // Pace 404 retries at 5s — gateway boot takes minutes, no
            // value in checking every 500ms during that window.
            backoff = Math.max(backoff, 5000)
          } else {
            log(`SSE non-200 (${code}); will retry`)
            lastLoggedStatus = code
          }
          res.resume()
          scheduleReconnect()
          return
        }
        if (lastLoggedStatus !== null && lastLoggedStatus !== 200) {
          log(`SSE 200 — gateway ready`)
        }
        lastLoggedStatus = 200
        backoff = 500
        let buffer = ''
        res.setEncoding('utf8')
        res.on('data', (chunk: string) => {
          buffer += chunk
          let idx: number
          while ((idx = buffer.indexOf('\n\n')) !== -1) {
            const frame = buffer.slice(0, idx)
            buffer = buffer.slice(idx + 2)
            for (const line of frame.split('\n')) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6)
                // Only forward valid JSON-RPC notifications. The first
                // frame is the endpoint URL — useless to a stdio client.
                try {
                  const obj = JSON.parse(data)
                  if (obj && obj.jsonrpc === '2.0' && obj.method) {
                    process.stdout.write(JSON.stringify(obj) + '\n')
                  }
                } catch { /* not JSON, ignore */ }
              }
            }
          }
        })
        res.on('end', scheduleReconnect)
        res.on('error', scheduleReconnect)
      },
    )
    req.on('error', () => scheduleReconnect())
    req.end()
  }
  const scheduleReconnect = () => {
    setTimeout(connect, backoff)
    backoff = Math.min(backoff * 2, 30000)
  }
  connect()
}

function main(): void {
  log(`bridging stdio ↔ ${BASE_URL}${MCP_PATH}${TOKEN ? ' (authenticated)' : ' (no token)'}`)

  // MCP uses newline-delimited JSON over stdio.
  const pending = new Set<Promise<unknown>>()
  const rl = readline.createInterface({ input: process.stdin })
  rl.on('line', (line) => {
    const trimmed = line.trim()
    if (!trimmed) return
    const task = (async () => {
      try {
        const response = await postRpc(trimmed)
        if (response) process.stdout.write(response + '\n')
      } catch (err: any) {
        log(`fatal: ${err?.message || err}`)
      }
    })()
    pending.add(task)
    task.finally(() => pending.delete(task))
  })
  // Real MCP clients keep stdin open for the lifetime of the session,
  // so EOF here means the host process is going away. Drain in-flight
  // requests so the last response actually makes it out before exit.
  rl.on('close', async () => {
    await Promise.allSettled(Array.from(pending))
    process.exit(0)
  })

  subscribeNotifications()
}

main()
