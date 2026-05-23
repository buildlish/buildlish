import type { Server as SocketIOServer, Socket, Namespace } from 'socket.io'
import jwt from 'jsonwebtoken'
import { randomBytes } from 'crypto'
import { logger } from '../logger'
import { config } from '../config'
import type {
  JoinRoomMessage,
  LeaveRoomMessage,
  SignalMessage,
  RtcPeerInfo,
  RoomJoinedEvent,
  WebRtcSignalingOptions,
  RtcIceServer,
} from './types'

const DEFAULT_NAMESPACE = '/webrtc'
const DEFAULT_MAX_PEERS = 50

function parseIceServersFromEnv(): RtcIceServer[] | undefined {
  // Format: "stun:stun.l.google.com:19302;turn:turn.example.com:3478?user=foo&pass=bar"
  const raw = process.env.WEBRTC_ICE_SERVERS
  if (!raw) return undefined
  const servers: RtcIceServer[] = []
  for (const part of raw.split(';').map((s) => s.trim()).filter(Boolean)) {
    const [urlPart, qs] = part.split('?')
    if (!urlPart) continue
    const server: RtcIceServer = { urls: urlPart }
    if (qs) {
      const params = new URLSearchParams(qs)
      const user = params.get('user') || undefined
      const pass = params.get('pass') || undefined
      if (user) server.username = user
      if (pass) server.credential = pass
    }
    servers.push(server)
  }
  return servers.length > 0 ? servers : undefined
}

interface RoomEntry {
  roomId: string
  tenantId: string
  peers: Map<string, RtcPeerInfo>
}

export class WebRtcSignalingServer {
  private nsp: Namespace | null = null
  private rooms = new Map<string, RoomEntry>()
  private peerToRooms = new Map<string, Set<string>>()
  private options: Required<Pick<WebRtcSignalingOptions, 'namespace' | 'maxPeersPerRoom'>> & {
    iceServers?: RtcIceServer[]
  }

  constructor(options: WebRtcSignalingOptions = {}) {
    this.options = {
      namespace: options.namespace || DEFAULT_NAMESPACE,
      maxPeersPerRoom: options.maxPeersPerRoom ?? DEFAULT_MAX_PEERS,
      iceServers: options.iceServers || parseIceServersFromEnv(),
    }
  }

  attach(io: SocketIOServer): Namespace {
    if (this.nsp) return this.nsp

    const nsp = io.of(this.options.namespace)

    nsp.use((socket, next) => {
      const token = (socket.handshake.auth as any)?.token
      if (!token) return next(new Error('Authentication required'))
      try {
        const secret = config.get('JWT_SECRET') as string
        const decoded = jwt.verify(token, secret) as any
        socket.data.userId = decoded.userId
        socket.data.tenantId = decoded.tenantId
        socket.data.displayName = decoded.name || decoded.email
        socket.data.peerId = randomBytes(8).toString('hex')
        next()
      } catch {
        next(new Error('Invalid token'))
      }
    })

    nsp.on('connection', (socket) => this.handleConnection(socket))

    this.nsp = nsp
    logger.info(`📞 WebRTC signaling ready on ${this.options.namespace}`)
    return nsp
  }

  private roomKey(tenantId: string, roomId: string): string {
    return `${tenantId}::${roomId}`
  }

  private handleConnection(socket: Socket): void {
    const peerId: string = socket.data.peerId
    logger.debug(`[webrtc] peer connected: ${peerId} user=${socket.data.userId}`)

    socket.on('join', (msg: JoinRoomMessage, ack?: (res: any) => void) => {
      this.handleJoin(socket, msg, ack)
    })

    socket.on('leave', (msg: LeaveRoomMessage) => {
      this.handleLeave(socket, msg.roomId)
    })

    socket.on('signal', (msg: SignalMessage) => {
      this.handleSignal(socket, msg)
    })

    socket.on('disconnect', () => {
      this.handleDisconnect(socket)
    })
  }

  private handleJoin(socket: Socket, msg: JoinRoomMessage, ack?: (res: any) => void): void {
    const tenantId: string = socket.data.tenantId
    const peerId: string = socket.data.peerId
    const userId: string = socket.data.userId

    if (!msg?.roomId) {
      ack?.({ ok: false, error: 'roomId required' })
      return
    }

    const key = this.roomKey(tenantId, msg.roomId)
    let room = this.rooms.get(key)
    if (!room) {
      room = { roomId: msg.roomId, tenantId, peers: new Map() }
      this.rooms.set(key, room)
    }

    if (room.peers.size >= this.options.maxPeersPerRoom) {
      ack?.({ ok: false, error: `room full (max ${this.options.maxPeersPerRoom})` })
      return
    }

    const peer: RtcPeerInfo = {
      peerId,
      userId,
      tenantId,
      displayName: msg.displayName || socket.data.displayName,
      metadata: msg.metadata,
      joinedAt: new Date(),
    }
    room.peers.set(peerId, peer)
    if (!this.peerToRooms.has(peerId)) this.peerToRooms.set(peerId, new Set())
    this.peerToRooms.get(peerId)!.add(key)

    socket.join(key)

    // Notify existing peers
    socket.to(key).emit('peer-joined', { roomId: msg.roomId, peer })

    // Hand back the roster + ICE servers to the joiner
    const response: RoomJoinedEvent = {
      roomId: msg.roomId,
      selfPeerId: peerId,
      peers: Array.from(room.peers.values()).filter((p) => p.peerId !== peerId),
      iceServers: this.options.iceServers,
    }
    ack?.({ ok: true, ...response })
  }

  private handleLeave(socket: Socket, roomId: string): void {
    const tenantId: string = socket.data.tenantId
    const peerId: string = socket.data.peerId
    const key = this.roomKey(tenantId, roomId)
    const room = this.rooms.get(key)
    if (!room) return

    room.peers.delete(peerId)
    this.peerToRooms.get(peerId)?.delete(key)
    socket.leave(key)
    socket.to(key).emit('peer-left', { roomId, peerId })

    if (room.peers.size === 0) this.rooms.delete(key)
  }

  private handleSignal(socket: Socket, msg: SignalMessage): void {
    const tenantId: string = socket.data.tenantId
    const fromPeerId: string = socket.data.peerId

    if (!msg?.roomId || !msg?.to || !msg?.kind) return

    const key = this.roomKey(tenantId, msg.roomId)
    const room = this.rooms.get(key)
    if (!room || !room.peers.has(fromPeerId) || !room.peers.has(msg.to)) return

    const targetSocket = this.findSocketByPeerId(msg.to)
    if (!targetSocket) return

    targetSocket.emit('signal', {
      roomId: msg.roomId,
      from: fromPeerId,
      kind: msg.kind,
      payload: msg.payload,
    })
  }

  private handleDisconnect(socket: Socket): void {
    const peerId: string = socket.data.peerId
    const roomKeys = this.peerToRooms.get(peerId)
    if (!roomKeys) return

    for (const key of roomKeys) {
      const room = this.rooms.get(key)
      if (!room) continue
      room.peers.delete(peerId)
      socket.to(key).emit('peer-left', { roomId: room.roomId, peerId })
      if (room.peers.size === 0) this.rooms.delete(key)
    }
    this.peerToRooms.delete(peerId)
  }

  private findSocketByPeerId(peerId: string): Socket | undefined {
    if (!this.nsp) return undefined
    for (const [, socket] of this.nsp.sockets) {
      if (socket.data.peerId === peerId) return socket
    }
    return undefined
  }

  /** Snapshot of all rooms — useful for an /admin observability endpoint. */
  getRooms(): Array<{ roomId: string; tenantId: string; peerCount: number }> {
    return Array.from(this.rooms.values()).map((r) => ({
      roomId: r.roomId,
      tenantId: r.tenantId,
      peerCount: r.peers.size,
    }))
  }
}

let singleton: WebRtcSignalingServer | null = null

/**
 * Initialise WebRTC signaling on the existing Socket.IO server.
 *
 *   const io = websocketService.initialize(httpServer)
 *   initWebRtcSignaling(io)
 *
 * Clients connect to `/webrtc` (same host) with a JWT, then emit
 * `join` / `signal` / `leave`. Returns the singleton so callers can
 * inspect room state via `getRooms()`.
 */
export function initWebRtcSignaling(
  io: SocketIOServer,
  options: WebRtcSignalingOptions = {},
): WebRtcSignalingServer {
  if (!singleton) {
    singleton = new WebRtcSignalingServer(options)
  }
  singleton.attach(io)
  return singleton
}

export function getWebRtcSignaling(): WebRtcSignalingServer | null {
  return singleton
}
