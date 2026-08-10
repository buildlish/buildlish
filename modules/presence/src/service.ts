/**
 * PresenceService — in-process room state with periodic GC.
 *
 * Process-singleton via Symbol.for so multiple module-import paths
 * share one map (same hazard we hit with ModelRegistry). For
 * multi-pod deployments, swap the `store` field for a Redis-backed
 * adapter that fires the same `change` events on cross-pod messages.
 * The public API stays the same.
 *
 * Lifecycle:
 *   join()           — user joins a room (one row per tab/socket)
 *   leave()          — explicit leave (browser close, route change)
 *   heartbeat()      — bumps lastHeartbeatAt; sweep ignores fresh rows
 *   focusField()     — soft lock + caret position (writes the DB row too)
 *   blurField()      — explicit release; otherwise lapses after TTL
 *   roomSnapshot()   — full state for a room (REST GET + new joiners)
 *
 * The service is event-driven: `on('change', ...)` lets the WebSocket
 * gateway publish room snapshots to connected sockets without coupling
 * the service to socket.io directly.
 */
import { logger } from '@buildlish/core'
import { EventEmitter } from 'events'
import type {
  RoomKey, PresenceMember, FieldFocus, RoomSnapshot,
} from './types.js'
import { HEARTBEAT_TTL_MS, FIELD_LOCK_TTL_MS, buildRoomKey, parseRoomKey } from './types.js'

interface RoomState {
  members: Map<string, PresenceMember>      // memberId → member
  fields: Map<string, Map<string, FieldFocus>>  // fieldName → (userId → focus)
}

class PresenceServiceImpl extends EventEmitter {
  private rooms = new Map<RoomKey, RoomState>()
  private socketToMember = new Map<string, { roomKey: RoomKey; memberId: string }>()
  private sweepTimer: ReturnType<typeof setInterval> | null = null

  start(): void {
    if (this.sweepTimer) return
    // Sweep every 10s — removes members past HEARTBEAT_TTL and field
    // focuses past FIELD_LOCK_TTL. Cheap; only touches in-memory state.
    this.sweepTimer = setInterval(() => this.sweepStale(), 10_000)
    logger.info('[presence] service started')
  }

  stop(): void {
    if (this.sweepTimer) clearInterval(this.sweepTimer)
    this.sweepTimer = null
    this.rooms.clear()
    this.socketToMember.clear()
  }

  join(socketId: string, opts: {
    tenantId: string
    userId: string
    model: string
    recordId: string
    userDisplay?: string
    userAvatar?: string
    client?: { userAgent?: string; page?: string }
  }): RoomSnapshot {
    const roomKey = buildRoomKey(opts.tenantId, opts.model, opts.recordId)
    const memberId = `${opts.userId}:${socketId}`
    const now = new Date().toISOString()

    let room = this.rooms.get(roomKey)
    if (!room) {
      room = { members: new Map(), fields: new Map() }
      this.rooms.set(roomKey, room)
    }
    room.members.set(memberId, {
      memberId,
      userId: opts.userId,
      userDisplay: opts.userDisplay,
      userAvatar: opts.userAvatar,
      tenantId: opts.tenantId,
      socketId,
      joinedAt: now,
      lastHeartbeatAt: now,
      client: opts.client,
    })
    this.socketToMember.set(socketId, { roomKey, memberId })

    const snap = this.roomSnapshot(roomKey)
    if (snap) this.emit('change', snap)
    return snap || this.emptySnapshot(roomKey)
  }

  leave(socketId: string): void {
    const ref = this.socketToMember.get(socketId)
    if (!ref) return
    this.socketToMember.delete(socketId)

    const room = this.rooms.get(ref.roomKey)
    if (!room) return
    const member = room.members.get(ref.memberId)
    room.members.delete(ref.memberId)
    // Release any field focus held by this member's user (only if
    // this was their last open tab in the room).
    if (member) {
      const stillHere = [...room.members.values()].some((m) => m.userId === member.userId)
      if (!stillHere) {
        for (const [fieldName, byUser] of room.fields) {
          if (byUser.delete(member.userId) && byUser.size === 0) room.fields.delete(fieldName)
        }
      }
    }
    if (room.members.size === 0) {
      this.rooms.delete(ref.roomKey)
    } else {
      const snap = this.roomSnapshot(ref.roomKey)
      if (snap) this.emit('change', snap)
    }
  }

  heartbeat(socketId: string): void {
    const ref = this.socketToMember.get(socketId)
    if (!ref) return
    const room = this.rooms.get(ref.roomKey)
    const m = room?.members.get(ref.memberId)
    if (m) m.lastHeartbeatAt = new Date().toISOString()
  }

  focusField(socketId: string, fieldName: string, opts: {
    cursorPosition?: number
    selectionStart?: number
    selectionEnd?: number
  } = {}): void {
    const ref = this.socketToMember.get(socketId)
    if (!ref) return
    const room = this.rooms.get(ref.roomKey)
    const member = room?.members.get(ref.memberId)
    if (!room || !member) return

    let byUser = room.fields.get(fieldName)
    if (!byUser) {
      byUser = new Map()
      room.fields.set(fieldName, byUser)
    }
    byUser.set(member.userId, {
      fieldName,
      userId: member.userId,
      userDisplay: member.userDisplay,
      userAvatar: member.userAvatar,
      startedAt: new Date().toISOString(),
      cursorPosition: opts.cursorPosition,
      selectionStart: opts.selectionStart,
      selectionEnd: opts.selectionEnd,
    })
    // Persist to DB so cross-pod clients can see it. Fire-and-forget;
    // a transient DB hiccup shouldn't block the WebSocket loop.
    this.persistFieldLock(ref.roomKey, member, fieldName, opts).catch((err) =>
      logger.debug(`[presence] field-lock persist failed: ${err?.message}`),
    )

    const snap = this.roomSnapshot(ref.roomKey)
    if (snap) this.emit('change', snap)
  }

  blurField(socketId: string, fieldName: string): void {
    const ref = this.socketToMember.get(socketId)
    if (!ref) return
    const room = this.rooms.get(ref.roomKey)
    const member = room?.members.get(ref.memberId)
    if (!room || !member) return
    const byUser = room.fields.get(fieldName)
    if (!byUser) return
    if (byUser.delete(member.userId) && byUser.size === 0) room.fields.delete(fieldName)
    this.deleteFieldLock(ref.roomKey, member.userId, fieldName).catch(() => {})
    const snap = this.roomSnapshot(ref.roomKey)
    if (snap) this.emit('change', snap)
  }

  roomSnapshot(roomKey: RoomKey): RoomSnapshot | null {
    const room = this.rooms.get(roomKey)
    const parts = parseRoomKey(roomKey)
    if (!room || !parts) return null
    const fields: Record<string, FieldFocus[]> = {}
    for (const [name, byUser] of room.fields) {
      fields[name] = [...byUser.values()]
    }
    return {
      roomKey,
      model: parts.model,
      recordId: parts.recordId,
      members: [...room.members.values()],
      fields,
    }
  }

  /** Cross-pod read path — looks at DB for locks the local memory
   *  doesn't have. REST consumers + new joiners use this to bootstrap
   *  before they get live updates over WS. */
  async snapshotWithDb(tenantId: string, model: string, recordId: string): Promise<RoomSnapshot> {
    const roomKey = buildRoomKey(tenantId, model, recordId)
    const local = this.roomSnapshot(roomKey) || this.emptySnapshot(roomKey)
    try {
      const { ModelRegistry } = await import('@buildlish/core')
      const FL = ModelRegistry.getAllModels().get('presence_field_locks')
      if (!FL) return local
      const rows: any[] = await FL.findAll({
        where: { model, recordId },
        limit: 200,
      })
      const now = Date.now()
      for (const row of rows) {
        if (new Date(row.expiresAt).getTime() < now) continue
        const list = local.fields[row.fieldName] || (local.fields[row.fieldName] = [])
        // Skip duplicate already-in-memory locks from the same user.
        if (list.some((f) => f.userId === row.userId)) continue
        list.push({
          fieldName: row.fieldName,
          userId: row.userId,
          userDisplay: row.userDisplay,
          userAvatar: row.userAvatar,
          startedAt: row.lockedAt,
          cursorPosition: row.cursorPosition,
          selectionStart: row.selectionStart,
          selectionEnd: row.selectionEnd,
        })
      }
    } catch (err: any) {
      logger.debug(`[presence] db snapshot merge skipped: ${err?.message}`)
    }
    return local
  }

  // ── Internals ────────────────────────────────────────────────────

  private emptySnapshot(roomKey: RoomKey): RoomSnapshot {
    const parts = parseRoomKey(roomKey)!
    return { roomKey, model: parts.model, recordId: parts.recordId, members: [], fields: {} }
  }

  private sweepStale(): void {
    const now = Date.now()
    for (const [roomKey, room] of this.rooms) {
      let changed = false
      for (const [memberId, m] of room.members) {
        if (now - new Date(m.lastHeartbeatAt).getTime() > HEARTBEAT_TTL_MS) {
          room.members.delete(memberId)
          this.socketToMember.delete(m.socketId)
          changed = true
        }
      }
      for (const [fieldName, byUser] of room.fields) {
        for (const [uid, focus] of byUser) {
          if (now - new Date(focus.startedAt).getTime() > FIELD_LOCK_TTL_MS) {
            byUser.delete(uid)
            changed = true
          }
        }
        if (byUser.size === 0) room.fields.delete(fieldName)
      }
      if (room.members.size === 0 && room.fields.size === 0) {
        this.rooms.delete(roomKey)
      } else if (changed) {
        const snap = this.roomSnapshot(roomKey)
        if (snap) this.emit('change', snap)
      }
    }
  }

  private async persistFieldLock(
    roomKey: RoomKey,
    member: PresenceMember,
    fieldName: string,
    pos: { cursorPosition?: number; selectionStart?: number; selectionEnd?: number },
  ): Promise<void> {
    const parts = parseRoomKey(roomKey)
    if (!parts) return
    const { ModelRegistry } = await import('@buildlish/core')
    const FL = ModelRegistry.getAllModels().get('presence_field_locks')
    if (!FL) return
    const expiresAt = new Date(Date.now() + FIELD_LOCK_TTL_MS * 2).toISOString()
    const existing: any[] = await FL.findAll({
      where: { model: parts.model, recordId: parts.recordId, fieldName, userId: member.userId },
      limit: 1,
    }).catch(() => [])
    const payload = {
      model: parts.model,
      recordId: parts.recordId,
      fieldName,
      userId: member.userId,
      userDisplay: member.userDisplay,
      userAvatar: member.userAvatar,
      cursorPosition: pos.cursorPosition,
      selectionStart: pos.selectionStart,
      selectionEnd: pos.selectionEnd,
      expiresAt,
    }
    if (existing.length > 0) await FL.update(existing[0].id, payload)
    else await FL.create(payload)
  }

  private async deleteFieldLock(roomKey: RoomKey, userId: string, fieldName: string): Promise<void> {
    const parts = parseRoomKey(roomKey)
    if (!parts) return
    const { ModelRegistry } = await import('@buildlish/core')
    const FL = ModelRegistry.getAllModels().get('presence_field_locks')
    if (!FL) return
    const existing: any[] = await FL.findAll({
      where: { model: parts.model, recordId: parts.recordId, fieldName, userId },
      limit: 1,
    }).catch(() => [])
    if (existing.length > 0) await FL.delete(existing[0].id)
  }
}

// Process-global singleton.
const SVC_KEY = Symbol.for('@buildlish/presence.Service')
type GlobalWithSvc = typeof globalThis & { [SVC_KEY]?: PresenceServiceImpl }
const __g = globalThis as GlobalWithSvc
export const PresenceService: PresenceServiceImpl =
  __g[SVC_KEY] ?? (__g[SVC_KEY] = new PresenceServiceImpl())
export type { RoomSnapshot, PresenceMember, FieldFocus }
