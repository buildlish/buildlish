// Explicit re-exports of the high-traffic bindings BEFORE the `export *`
// chain. Some loaders (tsx watch + Node ESM linker, observed in the
// Buildlish dev pipeline) fail to resolve named bindings transitively
// through nested `export *` re-exports — with `BaseModel` in particular
// going invisible at static link time and breaking the whole base
// module load. Naming the binding explicitly here guarantees it's part
// of the package-root namespace regardless of how a linker walks the
// star chain. Keep this list short — only add bindings if you see the
// same "does not provide an export named X" failure.
export { BaseModel } from './model/BaseModel'
export { db } from './database/connection'
export * from './database'
export * from './cache'
export * from './queue'
export * from './events'
export * from './logger'
export * from './config'
export * from './types'
export * from './utils'
export * from './model'
export * from './api'
export * from './auth'
export * from './validation'
export * from './middleware'
export * from './storage'
export * from './crypto'
export { PermissionManager, ResourcePermissions, createResourcePermissions, generateCrudPermissions, generateRole, CRUD_ACTIONS, SYSTEM_PERMISSIONS, DEFAULT_ROLES } from './permissions'
export * from './security'
export { DomainEngine, validateDomain, resolveVariable, resolveRecordInterpolation, isDomainLeaf, isDomainAND, isDomainOR, isDomainNOT, isDomain } from './domain'
export type { Domain, DomainExpression, DomainLeaf, DomainAND, DomainOR, DomainNOT, DomainContext, DomainSQLResult, DomainValue, ComparisonOperator } from './domain'
export * from './services'
export * from './workflow'
export * from './addon/AddonLoader'
export * from './websocket'
export * from './module/ModuleLoader'
export * from './module/ModuleBackup'
export * from './module/ModuleMigrationRunner'
export * from './module/validation'
// OpenAPI 3.0 spec generation + Swagger UI / ReDoc shells. Surfaced
// in core so any consumer can build a spec from the live ModelRegistry
// without depending on the `openapi` module being installed.
export * from './openapi'
// Server-side i18n formatting (money / number / date / relative) —
// pure helpers over Intl.*. Same reason as openapi: every module that
// emits user-facing values should be able to use them without
// importing yet another module.
export * from './formatting'
export * from './version'
export * from './reporting'
export * from './graphql'
export * from './service'
export * from './view'
export { metricsMiddleware, metricsEndpoint } from './metrics'
export * from './observability'
export * from './webhooks'
export * from './webrtc'
export * from './soap'
export * from './jsonrpc'
export * from './mosaic'
export * from './composer'

// Context Engine — cross-module relationship graph and context providers
export { ContextGraph, ContextProviderRegistry, ContextCache } from './context'
export type { GraphEdge, GraphNode, ContextSection, ContextProviderFn, DeclarativeContextProvider } from './context'

// MCP Server — auto-generates AI-accessible resources, tools, and prompts from ModelRegistry
export { MCPServer, createMCPRouter, mcpNotify, registerModuleAuthoringTools } from './mcp'
export type { MCPResource, MCPTool, MCPPrompt, MCPToolResult } from './mcp'

// Agent Graph — multi-agent runtime with StateGraph, Router, and specialized agents
export {
  StateGraph, START, END,
  createInitialState, loadRecordContext, describeModelForAgent,
  routerNode, routeByIntent,
  ModuleAgent, ModuleAgentRegistry,
  WorkflowAgentBridge,
  crmAgent, salesAgent, analystAgent,
  buildAgentGraph,
} from './agent'
export type {
  NodeFunction, ConditionalEdgeFn, GraphRunOptions,
  AgentState, ExtractedEntity, AgentContext as AIAgentContext, AgentMessage, AgentTool, ToolCallResult, AgentArtifact,
  IntentType,
  WorkflowAgentHook, WorkflowHookAction,
} from './agent'

// Re-export Express types so modules only need @buildlish/core
export type { Express, Request, Response, NextFunction } from 'express'
// `Router` is both a value (factory function) and a type — re-export both
// so modules can do `import { Router } from '@buildlish/core'` and call it.
export { Router } from 'express'
export type { Router as RouterType } from 'express'