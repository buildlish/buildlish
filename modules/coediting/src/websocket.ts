/**
 * Wire-protocol for co-editing.
 *
 * Client → Server:
 *   coedit:open  { model, recordId, fieldName }      → server replies with full state
 *   coedit:op    { model, recordId, fieldName, payload, clientClock? }
 *   coedit:close { model, recordId, fieldName }
 *
 * Server → Client:
 *   coedit:state { model, recordId, fieldName, revision, snapshot, pending? }
 *   coedit:op    { model, recordId, fieldName, revision, payload, userId, originSocketId }
 *   coedit:error { message }
 *
 * The "originSocketId" lets the publishing tab ignore the echoed op
 * to avoid input-cursor jumps. All other tabs apply the op.
 *
 * Fan-out room: `coedit:${tenantId}::${model}::${recordId}::${fieldName}`
 * — narrower than presence rooms so two fields on the same record
 * don't cross-broadcast.
 */
import { logger, websocketService } from '@buildlish/core'
import { CoeditService } from './service.js'

function roomFor(tenantId: string, model: string, recordId: string, field: string): string {
  return `coedit:${tenantId}::${model}::${recordId}::${field}`
}

export function bindCoeditingHandlers(): void {
  const io = websocketService.getIO()
  if (!io) {
    logger.warn('[coediting] WebSocket server not initialized — handlers not bound')
    return
  }

  io.on('connection', (socket) => {
    const userId: string = socket.data.userId
    const tenantId: string = socket.data.tenantId

    socket.on('coedit:open', async (msg: any) => {
      try {
        if (!msg?.model || !msg?.recordId || !msg?.fieldName) {
          return socket.emit('coedit:error', { message: 'model, recordId, fieldName required' })
        }
        await CoeditService.ensureDoc(String(msg.model), String(msg.recordId), String(msg.fieldName), msg.backend || 'log')
        await socket.join(roomFor(tenantId, String(msg.model), String(msg.recordId), String(msg.fieldName)))
        const state = await CoeditService.load(String(msg.model), String(msg.recordId), String(msg.fieldName))
        socket.emit('coedit:state', { model: msg.model, recordId: msg.recordId, fieldName: msg.fieldName, ...state })
      } catch (err: any) {
        socket.emit('coedit:error', { message: err?.message || 'open failed' })
      }
    })

    socket.on('coedit:op', async (msg: any) => {
      try {
        if (!msg?.model || !msg?.recordId || !msg?.fieldName) {
          return socket.emit('coedit:error', { message: 'model, recordId, fieldName required' })
        }
        const { revision, snapshot } = await CoeditService.submit(
          String(msg.model), String(msg.recordId), String(msg.fieldName),
          {
            payload: msg.payload,
            clientClock: typeof msg.clientClock === 'number' ? msg.clientClock : undefined,
            originSocketId: socket.id,
            userId,
          },
        )
        const room = roomFor(tenantId, String(msg.model), String(msg.recordId), String(msg.fieldName))
        io.to(room).emit('coedit:op', {
          model: msg.model, recordId: msg.recordId, fieldName: msg.fieldName,
          revision, payload: msg.payload, snapshot,
          userId, originSocketId: socket.id,
        })
      } catch (err: any) {
        socket.emit('coedit:error', { message: err?.message || 'op failed' })
      }
    })

    socket.on('coedit:close', async (msg: any) => {
      try {
        if (!msg?.model || !msg?.recordId || !msg?.fieldName) return
        await socket.leave(roomFor(tenantId, String(msg.model), String(msg.recordId), String(msg.fieldName)))
      } catch { /* ignore */ }
    })
  })

  logger.info('[coediting] WebSocket handlers bound')
}
