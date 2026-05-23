/**
 * WebRTC is peer-to-peer; the server's only job is signaling — relaying
 * the SDP offer/answer and ICE candidates between peers so they can
 * establish a direct connection. Media never flows through the server.
 *
 * These messages are exchanged over Socket.IO on the `/webrtc` namespace.
 */

export interface RtcPeerInfo {
  peerId: string
  userId: string
  tenantId: string
  displayName?: string
  metadata?: Record<string, any>
  joinedAt: Date
}

export interface RtcRoomState {
  roomId: string
  tenantId: string
  peers: RtcPeerInfo[]
  createdAt: Date
}

/** Client → server: join a signaling room. */
export interface JoinRoomMessage {
  roomId: string
  displayName?: string
  metadata?: Record<string, any>
}

/** Client → server: leave a signaling room. */
export interface LeaveRoomMessage {
  roomId: string
}

/** Client → server: forward an SDP offer/answer or ICE candidate to a specific peer. */
export interface SignalMessage {
  roomId: string
  to: string
  kind: 'offer' | 'answer' | 'ice-candidate'
  payload: any
}

/** Server → client: peer joined the room (sent to existing members). */
export interface PeerJoinedEvent {
  roomId: string
  peer: RtcPeerInfo
}

/** Server → client: peer left or disconnected. */
export interface PeerLeftEvent {
  roomId: string
  peerId: string
}

/** Server → client: roster snapshot sent to the new joiner. */
export interface RoomJoinedEvent {
  roomId: string
  selfPeerId: string
  peers: RtcPeerInfo[]
  iceServers?: RtcIceServer[]
}

/** Server → client: incoming signal from another peer. */
export interface IncomingSignalEvent {
  roomId: string
  from: string
  kind: 'offer' | 'answer' | 'ice-candidate'
  payload: any
}

export interface RtcIceServer {
  urls: string | string[]
  username?: string
  credential?: string
}

export interface WebRtcSignalingOptions {
  namespace?: string
  /** Hard cap on peers per room to bound fan-out. Default 50. */
  maxPeersPerRoom?: number
  /** STUN/TURN servers handed to each joiner so they don't need to hardcode. */
  iceServers?: RtcIceServer[]
}
