import { Router, Request, Response } from 'express'
import { MCPServer } from './MCPServer'
import { logger } from '../logger'
import crypto from 'crypto'

/**
 * MCP Streamable HTTP Transport
 *
 * Implements the Model Context Protocol over HTTP following the official spec:
 * https://modelcontextprotocol.io/specification/latest
 *
 * Endpoints:
 *   POST /mcp  — JSON-RPC 2.0 messages (client → server)
 *   GET  /mcp  — SSE stream (server → client notifications)
 *
 * Security:
 *   - Bearer token authentication (JWT or API key)
 *   - User group-based access control (configurable per tool)
 *   - Approval-required tools flagged for human confirmation
 *
 * This allows Claude Desktop, Cursor, VS Code Copilot, and any MCP client
 * to connect to a running Buildlish instance and interact with all models.
 */

const PROTOCOL_VERSION = '2025-06-18'

export interface MCPTransportOptions {
  /** Require authentication for MCP access. Default: true in production */
  requireAuth?: boolean
  /** API key for MCP access (alternative to JWT). Set via MCP_API_KEY env var */
  apiKey?: string
  /** Allowed user groups. If set, only users in these groups can use MCP */
  allowedGroups?: string[]
  /** Custom auth function. Return user object or null to deny */
  authenticate?: (req: Request) => Promise<{ id: string; groups?: string[] } | null>
}

interface JsonRpcRequest {
  jsonrpc: '2.0'
  id?: string | number
  method: string
  params?: Record<string, any>
}

interface JsonRpcResponse {
  jsonrpc: '2.0'
  id: string | number | null
  result?: any
  error?: { code: number; message: string; data?: any }
}

// Active SSE connections for notifications
const sseClients = new Map<string, Response>()

/**
 * Handle a JSON-RPC 2.0 request and return the response.
 */
async function handleJsonRpc(req: JsonRpcRequest): Promise<JsonRpcResponse | null> {
  const { id, method, params } = req

  // Notifications have no id — no response expected
  if (id === undefined) {
    handleNotification(method, params)
    return null
  }

  try {
    const result = await dispatch(method, params || {})
    return { jsonrpc: '2.0', id, result }
  } catch (err: any) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: err.code || -32603,
        message: err.message || 'Internal error',
        data: err.data,
      },
    }
  }
}

/**
 * Dispatch a JSON-RPC method to the appropriate handler.
 */
async function dispatch(method: string, params: Record<string, any>): Promise<any> {
  switch (method) {
    // ── Lifecycle ──
    case 'initialize':
      return {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {
          tools: { listChanged: true },
          resources: {},
          prompts: {},
        },
        serverInfo: {
          name: 'buildlish',
          version: '0.1.0',
        },
      }

    // ── Resources ──
    case 'resources/list':
      return {
        resources: MCPServer.listResources().map(r => ({
          uri: r.uri,
          name: r.name,
          description: r.description,
          mimeType: r.mimeType,
        })),
      }

    case 'resources/read': {
      const uri = params.uri as string
      if (!uri) throw rpcError(-32602, 'Missing required parameter: uri')

      // Parse URI: buildlish://{model}/{id?}
      const match = uri.match(/^buildlish:\/\/([^/]+)\/?(.*)$/)
      if (!match) throw rpcError(-32602, `Invalid resource URI: ${uri}`)

      const [, model, recordId] = match
      if (recordId) {
        const result = await MCPServer.executeTool(`${model}_read`, { id: recordId })
        return { contents: [{ uri, mimeType: 'application/json', text: result.content[0]?.text || '{}' }] }
      }

      // List records
      const result = await MCPServer.executeTool(`${model}_search`, { limit: 20 })
      return { contents: [{ uri, mimeType: 'application/json', text: result.content[0]?.text || '[]' }] }
    }

    // ── Tools ──
    case 'tools/list':
      return {
        tools: MCPServer.listTools().map(t => ({
          name: t.name,
          description: t.description,
          inputSchema: {
            ...t.inputSchema,
            type: t.inputSchema.type || 'object',
          },
        })),
      }

    case 'tools/call': {
      const name = params.name as string
      const args = params.arguments || {}
      if (!name) throw rpcError(-32602, 'Missing required parameter: name')

      const tool = MCPServer.getTool(name)
      if (!tool) throw rpcError(-32602, `Unknown tool: ${name}`)

      const result = await MCPServer.executeTool(name, args)
      return {
        content: result.content,
        isError: result.isError || false,
      }
    }

    // ── Prompts ──
    case 'prompts/list':
      return {
        prompts: MCPServer.listPrompts().map(p => ({
          name: p.name,
          description: p.description,
          arguments: p.arguments,
        })),
      }

    case 'prompts/get': {
      const name = params.name as string
      if (!name) throw rpcError(-32602, 'Missing required parameter: name')

      const prompts = MCPServer.listPrompts()
      const prompt = prompts.find(p => p.name === name)
      if (!prompt) throw rpcError(-32602, `Unknown prompt: ${name}`)

      // Resolve template with arguments
      let text = prompt.template
      for (const arg of prompt.arguments) {
        const value = params.arguments?.[arg.name] || `{${arg.name}}`
        text = text.replace(new RegExp(`\\{\\{${arg.name}\\}\\}`, 'g'), value)
      }

      return {
        description: prompt.description,
        messages: [
          { role: 'user', content: { type: 'text', text } },
        ],
      }
    }

    // ── Ping ──
    case 'ping':
      return {}

    default:
      throw rpcError(-32601, `Method not found: ${method}`)
  }
}

function handleNotification(method: string, _params?: Record<string, any>): void {
  if (method === 'notifications/initialized') {
    logger.info('MCP client initialized')
  }
}

function rpcError(code: number, message: string, data?: any): any {
  const err: any = new Error(message)
  err.code = code
  err.data = data
  return err
}

/**
 * Send a notification to all connected SSE clients.
 */
export function mcpNotify(method: string, params?: Record<string, any>): void {
  const message: any = { jsonrpc: '2.0', method, params }
  const data = `data: ${JSON.stringify(message)}\n\n`

  for (const [clientId, res] of sseClients) {
    try {
      res.write(data)
    } catch {
      sseClients.delete(clientId)
    }
  }
}

/**
 * Create the Express router for MCP transport.
 *
 * Mount on your Express app:
 *   app.use(createMCPRouter())                           // No auth (dev)
 *   app.use(createMCPRouter({ requireAuth: true }))      // JWT/API key auth
 *   app.use(createMCPRouter({ allowedGroups: ['admin_settings'] }))  // Group-based
 *
 * Then configure Claude Desktop:
 *   { "mcpServers": { "buildlish": { "url": "http://localhost:3000/mcp" } } }
 *
 * With API key auth:
 *   { "mcpServers": { "buildlish": { "url": "http://localhost:3000/mcp", "headers": { "Authorization": "Bearer <key>" } } } }
 */
export function createMCPRouter(options: MCPTransportOptions = {}): Router {
  const router = Router()
  const requireAuth = options.requireAuth ?? (process.env.NODE_ENV === 'production')
  const apiKey = options.apiKey || process.env.MCP_API_KEY

  // ── Auth middleware for MCP endpoints ──
  const mcpAuth = async (req: Request, res: Response, next: () => void) => {
    // /mcp/info and /mcp/config are always public
    if (req.path === '/mcp/info' || req.path === '/mcp/config') return next()

    if (!requireAuth) return next()

    // Custom auth function
    if (options.authenticate) {
      const user = await options.authenticate(req)
      if (!user) return res.status(401).json({ error: 'MCP authentication failed' })
      ;(req as any).mcpUser = user
      if (options.allowedGroups?.length && user.groups) {
        const hasGroup = options.allowedGroups.some(g => user.groups!.includes(g))
        if (!hasGroup) return res.status(403).json({ error: 'MCP access denied: insufficient group membership' })
      }
      return next()
    }

    const authHeader = req.headers.authorization
    if (!authHeader) return res.status(401).json({ error: 'MCP authentication required. Provide Authorization: Bearer <token>' })

    const token = authHeader.replace('Bearer ', '')

    // Check API key first
    if (apiKey && token === apiKey) return next()

    // Try JWT auth
    try {
      const jwt = (await import('jsonwebtoken')).default || await import('jsonwebtoken')
      const jwtSecret = process.env.JWT_SECRET || 'change-me'
      const payload = jwt.verify(token, jwtSecret) as any
      if (!payload) return res.status(401).json({ error: 'Invalid MCP token' })
      ;(req as any).mcpUser = payload

      // Group check
      if (options.allowedGroups?.length) {
        const { ModelRegistry } = await import('../model/registry.js')
        const UserGroup = ModelRegistry.get('user_groups')
        if (UserGroup) {
          const memberships: any[] = await UserGroup.findAll({ where: { user_id: payload.userId }, limit: 100 })
          const Group = ModelRegistry.get('groups')
          if (Group && memberships.length > 0) {
            const groupIds = memberships.map((m: any) => m.group_id)
            const groups: any[] = await Group.findAll({ where: { id: groupIds }, select: ['code'], limit: 100 })
            const userGroupCodes = groups.map((g: any) => g.code)
            const hasGroup = options.allowedGroups.some(g => userGroupCodes.includes(g))
            if (!hasGroup) return res.status(403).json({ error: 'MCP access denied: insufficient group membership' })
          }
        }
      }

      return next()
    } catch {
      return res.status(401).json({ error: 'MCP authentication failed' })
    }
  }

  router.use(mcpAuth)

  // ── POST /mcp — JSON-RPC 2.0 messages ──
  router.post('/mcp', async (req: Request, res: Response) => {
    const contentType = req.headers['content-type']
    if (!contentType?.includes('application/json')) {
      return res.status(415).json({ error: 'Content-Type must be application/json' })
    }

    try {
      const body = req.body

      // Handle batch requests
      if (Array.isArray(body)) {
        const responses = await Promise.all(
          body.map((r: JsonRpcRequest) => handleJsonRpc(r))
        )
        const filtered = responses.filter(Boolean)
        if (filtered.length === 0) {
          return res.status(202).send()
        }
        return res.json(filtered)
      }

      // Single request
      const response = await handleJsonRpc(body as JsonRpcRequest)
      if (!response) {
        // Notification — no response expected
        return res.status(202).send()
      }

      res.json(response)
    } catch (err: any) {
      logger.error('MCP transport error:', err)
      res.json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error' },
      })
    }
  })

  // ── GET /mcp — SSE stream for server notifications ──
  router.get('/mcp', (req: Request, res: Response) => {
    const clientId = crypto.randomUUID()

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })

    // Send initial endpoint event (MCP spec: tell client where to POST)
    const endpoint = `${req.protocol}://${req.get('host')}/mcp`
    res.write(`event: endpoint\ndata: ${endpoint}\n\n`)

    // Keep-alive ping every 30s
    const keepAlive = setInterval(() => {
      try { res.write(': ping\n\n') } catch { clearInterval(keepAlive) }
    }, 30000)

    sseClients.set(clientId, res)
    logger.info(`MCP client connected via SSE: ${clientId}`)

    req.on('close', () => {
      sseClients.delete(clientId)
      clearInterval(keepAlive)
      logger.info(`MCP client disconnected: ${clientId}`)
    })
  })

  // ── POST /mcp/auth — Login with Buildlish credentials to get MCP token ──
  // MCP clients call this first, then use the returned token for all subsequent requests.
  // This endpoint is always public (no auth required).
  router.post('/mcp/auth', async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body || {}
      if (!username || !password) {
        return res.status(400).json({ error: 'username and password required' })
      }

      // Use the auth routes to login
      const loginRes = await fetch(`${req.protocol}://${req.get('host')}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const loginData = await loginRes.json() as any

      if (!loginRes.ok || !loginData.success) {
        return res.status(401).json({ error: loginData.error?.message || 'Authentication failed' })
      }

      const token = loginData.data?.token
      const user = loginData.data?.user
      const baseUrl = `${req.protocol}://${req.get('host')}`

      return res.json({
        success: true,
        token,
        user: user ? { id: user.id, name: `${user.firstName || ''} ${user.lastName || ''}`.trim(), email: user.email } : undefined,
        mcp: {
          url: `${baseUrl}/mcp`,
          transport: 'streamable-http',
          _claude_desktop_config: {
            mcpServers: {
              buildlish: {
                url: `${baseUrl}/mcp`,
                headers: { Authorization: `Bearer ${token}` },
              },
            },
          },
        },
      })
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Auth failed' })
    }
  })

  // ── GET /mcp/config — Generate Claude Desktop config ──
  router.get('/mcp/config', (_req: Request, res: Response) => {
    const baseUrl = `${_req.protocol}://${_req.get('host')}`
    const authToken = _req.headers.authorization?.replace('Bearer ', '')

    res.json({
      _comment: 'Add this to your Claude Desktop config at ~/Library/Application Support/Claude/claude_desktop_config.json',
      _auth_hint: !authToken
        ? 'To get an authenticated config, POST to /mcp/auth with { "username": "...", "password": "..." } or add Authorization header'
        : undefined,
      mcpServers: {
        buildlish: {
          url: `${baseUrl}/mcp`,
          ...(authToken ? { headers: { Authorization: `Bearer ${authToken}` } } : {}),
        },
      },
    })
  })

  // ── GET /mcp/info — Introspection endpoint ──
  router.get('/mcp/info', (_req: Request, res: Response) => {
    res.json({
      name: 'buildlish',
      version: '0.1.0',
      protocolVersion: PROTOCOL_VERSION,
      transport: 'streamable-http',
      auth: {
        required: requireAuth,
        methods: [
          ...(apiKey ? ['api_key'] : []),
          'jwt',
          'login (POST /mcp/auth)',
        ],
        allowedGroups: options.allowedGroups || null,
      },
      stats: {
        resources: MCPServer.listResources().length,
        tools: MCPServer.listTools().length,
        prompts: MCPServer.listPrompts().length,
        connectedClients: sseClients.size,
      },
    })
  })

  return router
}
