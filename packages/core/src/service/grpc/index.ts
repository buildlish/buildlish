/**
 * gRPC transport for cross-service calls.
 *
 *   createGrpcServer({ port: 50051 })              — boot a server
 *   GrpcRemoteService.invoke(svc, table, op, ...)  — call a service
 *
 * Used opt-in via the service's manifest:
 *   { code: 'crm', grpcPort: 50051, transport: 'grpc', baseUrl: '...' }
 *
 * When `transport === 'grpc'` the unified RemoteService.json() and
 * BaseModel CRUD methods route automatically through gRPC. Otherwise
 * the existing HTTP transport is used. Tracing + circuit breaking
 * + tenant context propagation are identical to HTTP.
 */
export { createGrpcServer, getLocalGrpcEndpoint } from './GrpcServer'
export type { GrpcServerOptions, CreateGrpcServerResult } from './GrpcServer'
export { getGrpcClient, closeGrpcClients } from './GrpcClient'
export { GrpcRemoteService } from './GrpcRemoteService'
export type { GrpcInvokeOptions } from './GrpcRemoteService'
