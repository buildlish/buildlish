/**
 * WebRTC signaling — server-side relay for peer connection setup.
 *
 *   initWebRtcSignaling(io, { iceServers: [...] })
 *
 * Media (audio/video/data) is peer-to-peer once the SDP offer/answer +
 * ICE candidates are exchanged. The server only relays those signals
 * and tracks room membership. STUN/TURN servers can be supplied
 * inline or via the `WEBRTC_ICE_SERVERS` env var, format:
 *   `stun:stun.l.google.com:19302;turn:turn.example.com:3478?user=foo&pass=bar`
 *
 * Client flow (browser):
 *
 *   const socket = io('/webrtc', { auth: { token } })
 *   socket.emit('join', { roomId }, ({ peers, iceServers, selfPeerId }) => {
 *     // For each existing peer, create an RTCPeerConnection, offer, send via 'signal'
 *   })
 *   socket.on('peer-joined', ({ peer }) => { ... })
 *   socket.on('signal', ({ from, kind, payload }) => { ... })
 */
export { WebRtcSignalingServer, initWebRtcSignaling, getWebRtcSignaling } from './SignalingServer'
export type {
  RtcPeerInfo,
  RtcRoomState,
  RtcIceServer,
  WebRtcSignalingOptions,
  JoinRoomMessage,
  LeaveRoomMessage,
  SignalMessage,
  PeerJoinedEvent,
  PeerLeftEvent,
  RoomJoinedEvent,
  IncomingSignalEvent,
} from './types'
