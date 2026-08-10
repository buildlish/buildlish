/**
 * Public types for the presence module.
 *
 *   • A `roomKey` is `tenantId::model::recordId`. Two users on the
 *     same record share a room; presence updates fan out to room
 *     members only. Cross-tenant leaks are impossible because the
 *     tenant id is baked into the key.
 *   • A `PresenceMember` is one tab/session. A user with two tabs
 *     open on the same record shows up twice — that's intentional
 *     (close one tab → presence updates immediately).
 *   • A `FieldFocus` is the editing intent. Hint, not enforcement.
 */

export type RoomKey = string  // `${tenantId}::${model}::${recordId}`

export interface PresenceMember {
  /** Stable per-tab identity — `${userId}:${socketId}` */
  memberId: string
  userId: string
  userDisplay?: string
  userAvatar?: string
  tenantId: string
  socketId: string
  joinedAt: string             // ISO
  lastHeartbeatAt: string      // ISO
  /** Tab metadata for "X is here on tab N" hints. */
  client?: {
    userAgent?: string
    page?: string              // URL or screen id
  }
}

export interface FieldFocus {
  fieldName: string
  userId: string
  userDisplay?: string
  userAvatar?: string
  startedAt: string
  cursorPosition?: number
  selectionStart?: number
  selectionEnd?: number
}

export interface RoomSnapshot {
  roomKey: RoomKey
  model: string
  recordId: string
  members: PresenceMember[]
  fields: Record<string, FieldFocus[]>   // fieldName → list of editors
}

export const HEARTBEAT_TTL_MS = 30_000              // member expires if no heartbeat in 30s
export const FIELD_LOCK_TTL_MS = 15_000             // field focus expires faster — caret blur should be immediate

export function buildRoomKey(tenantId: string, model: string, recordId: string): RoomKey {
  return `${tenantId}::${model}::${recordId}`
}

export function parseRoomKey(key: RoomKey): { tenantId: string; model: string; recordId: string } | null {
  const parts = key.split('::')
  if (parts.length !== 3) return null
  return { tenantId: parts[0]!, model: parts[1]!, recordId: parts[2]! }
}
