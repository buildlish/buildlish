/**
 * Loads the generic gateway.proto at runtime via @grpc/proto-loader.
 *
 * No code-generation step is needed: the .proto definition is read
 * directly from the file system. This keeps the dev loop fast and
 * avoids forcing module authors to maintain typed RPCs per model.
 */
import path from 'path'
import { fileURLToPath } from 'url'
import { loadSync } from '@grpc/proto-loader'
import * as grpc from '@grpc/grpc-js'

// Replacement for CJS `__dirname` — required after @buildlish/core
// became "type": "module". Node 22 also exposes `import.meta.dirname`
// natively but going via fileURLToPath keeps this compatible with
// older runtimes and bundlers.
const __dirname = path.dirname(fileURLToPath(import.meta.url))

let cachedDescriptor: any = null

export function loadGatewayProto(): any {
  if (cachedDescriptor) return cachedDescriptor

  const protoPath = path.join(__dirname, 'proto', 'gateway.proto')
  const packageDefinition = loadSync(protoPath, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  })
  cachedDescriptor = grpc.loadPackageDefinition(packageDefinition).buildlish
  return cachedDescriptor
}
