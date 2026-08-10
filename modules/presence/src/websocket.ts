/**
 * Bind presence handlers to the core WebSocket server.
 *
 * Each socket can be in at most one presence room at a time (the
 * one for the record currently open in that tab). When the client
 * navigates, it should explicitly `presence:leave` then `presence:join`
 * — the server cleans up the old room if it's not explicitly left.
 *
 * Wire-protocol messages (client → server):
 *   presence:join     { model, recordId, userDisplay?, userAvatar?, page? }
 *   presence:leave    {}
 *   presence:heartbeat{}
 *   presence:focus    { fieldName, cursorPosition?, selectionStart?, selectionEnd? }
 *   presence:blur     { fieldName }
 *
 * Server → client:
 *   presence:snapshot { roomSnapshot } — sent on join + every change
 *   presence:error    { message }
 *
 * The server side broadcasts snapshots to the room's socket.io room
 * `presence:${roomKey}` so a single emit reaches every member of that
 * record. Cross-pod fan-out requires Redis adapter for socket.io;
 * the service-level change events still fire locally and the DB
 * field-lock rows give cross-pod visibility on the slower path.
 */
import { logger, websocketService } from '@buildlish/core'
import { PresenceService } from './service.js'
import { buildRoomKey } from './types.js'

export function bindPresenceHandlers(): void {
  const io = websocketService.getIO()
  if (!io) {
    logger.warn('[presence] WebSocket server not initialized — handlers not bound')
    return
  }

  // Forward service-level change events to the matching socket.io room.
  PresenceService.on('change', (snap: any) => {
    io.to(`presence:${snap.roomKey}`).emit('presence:snapshot', snap)
  })

  io.on('connection', (socket) => {
    const userId: string = socket.data.userId
    const tenantId: string = socket.data.tenantId

    socket.on('presence:join', async (msg: any) => {
      try {
        if (!tenantId) return socket.emit('presence:error', { message: 'no tenant on socket' })
        if (!msg?.model || !msg?.recordId) return socket.emit('presence:error', { message: 'model and recordId required' })

        const roomKey = buildRoomKey(tenantId, String(msg.model), String(msg.recordId))
        await socket.join(`presence:${roomKey}`)
        const snap = PresenceService.join(socket.id, {
          tenantId, userId,
          model: String(msg.model),
          recordId: String(msg.recordId),
          userDisplay: msg?.userDisplay,
          userAvatar: msg?.userAvatar,
          client: { userAgent: socket.handshake.headers['user-agent'], page: msg?.page },
        })
        // Send the joiner the initial snapshot directly — the `change`
        // event will also fan out to the rest of the room.
        socket.emit('presence:snapshot', snap)
      } catch (err: any) {
        socket.emit('presence:error', { message: err?.message || 'presence join failed' })
      }
    })

    socket.on('presence:leave', async () => {
      try {
        PresenceService.leave(socket.id)
        // Best-effort detach from every presence:* room this socket is in.
        for (const room of socket.rooms) {
          if (typeof room === 'string' && room.startsWith('presence:')) await socket.leave(room)
        }
      } catch { /* ignore */ }
    })

    socket.on('presence:heartbeat', () => {
      PresenceService.heartbeat(socket.id)
    })

    socket.on('presence:focus', (msg: any) => {
      if (!msg?.fieldName) return
      PresenceService.focusField(socket.id, String(msg.fieldName), {
        cursorPosition: typeof msg.cursorPosition === 'number' ? msg.cursorPosition : undefined,
        selectionStart: typeof msg.selectionStart === 'number' ? msg.selectionStart : undefined,
        selectionEnd: typeof msg.selectionEnd === 'number' ? msg.selectionEnd : undefined,
      })
    })

    socket.on('presence:blur', (msg: any) => {
      if (!msg?.fieldName) return
      PresenceService.blurField(socket.id, String(msg.fieldName))
    })

    socket.on('disconnect', () => {
      // Release everything held by this tab.
      try { PresenceService.leave(socket.id) } catch { /* ignore */ }
    })
  })

  logger.info('[presence] WebSocket handlers bound')
}
