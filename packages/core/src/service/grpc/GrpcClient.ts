/**
 * GrpcClient — pooled gRPC clients keyed by service endpoint.
 *
 * Reuses a single grpc-js channel per endpoint (HTTP/2 multiplexes many
 * concurrent calls on one connection). Channels are created lazily on
 * first use and stay open for the lifetime of the process.
 */
import * as grpc from '@grpc/grpc-js'
import { loadGatewayProto } from './loadProto'

interface PooledClient {
  client: any
  endpoint: string
}

const pool = new Map<string, PooledClient>()

/**
 * Return a Gateway client for the given endpoint (host:port).
 * Lazy: creates and caches on first call.
 */
export function getGrpcClient(endpoint: string): any {
  const existing = pool.get(endpoint)
  if (existing) return existing.client

  const proto = loadGatewayProto()
  const client = new proto.Gateway(
    endpoint,
    grpc.credentials.createInsecure(),
    {
      // Keep-alive so idle channels stay warm — same intent as HTTP
      // keep-alive but enforced by HTTP/2.
      'grpc.keepalive_time_ms': 30_000,
      'grpc.keepalive_timeout_ms': 10_000,
      'grpc.keepalive_permit_without_calls': 1,
      // Reasonable upper bounds for ERP-style payloads (1 MB).
      'grpc.max_receive_message_length': 4 * 1024 * 1024,
      'grpc.max_send_message_length':    4 * 1024 * 1024,
    },
  )
  pool.set(endpoint, { client, endpoint })
  return client
}

/** Close all pooled clients (call on graceful shutdown / in tests) */
export function closeGrpcClients(): void {
  for (const { client } of pool.values()) {
    try { client.close?.() } catch {}
  }
  pool.clear()
}
