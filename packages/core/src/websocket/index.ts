import { Server as SocketIOServer, Socket } from 'socket.io'
import { Server as HttpServer } from 'http'
import jwt from 'jsonwebtoken'
import { logger } from '../logger'
import { config } from '../config'

export class WebSocketService {
  private static instance: WebSocketService
  private io: SocketIOServer | null = null

  static getInstance(): WebSocketService {
    if (!this.instance) {
      this.instance = new WebSocketService()
    }
    return this.instance
  }

  initialize(server: HttpServer): SocketIOServer {
    const origins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173,http://localhost:5174,http://localhost:5175').split(',')

    this.io = new SocketIOServer(server, {
      cors: { origin: origins, credentials: true },
      path: '/socket.io',
    })

    this.io.use((socket, next) => {
      const token = socket.handshake.auth.token
      if (!token) return next(new Error('Authentication required'))
      try {
        const jwtSecret = config.get('JWT_SECRET') || 'default-jwt-secret-change-in-production'
        const decoded = jwt.verify(token, jwtSecret as string) as any
        socket.data.userId = decoded.userId
        socket.data.tenantId = decoded.tenantId
        next()
      } catch {
        next(new Error('Invalid token'))
      }
    })

    this.io.on('connection', (socket: Socket) => {
      const userId = socket.data.userId
      socket.join(`user:${userId}`)
      logger.info(`🔌 WebSocket connected: user ${userId}`)

      socket.on('disconnect', () => {
        logger.info(`🔌 WebSocket disconnected: user ${userId}`)
      })
    })

    logger.info('🔌 WebSocket server initialized')
    return this.io
  }

  getIO(): SocketIOServer | null {
    return this.io
  }

  emitToUser(userId: string, event: string, data: any): void {
    this.io?.to(`user:${userId}`).emit(event, data)
  }

  emitToUsers(userIds: string[], event: string, data: any): void {
    for (const userId of userIds) {
      this.io?.to(`user:${userId}`).emit(event, data)
    }
  }

  broadcast(event: string, data: any): void {
    this.io?.emit(event, data)
  }
}

export const websocketService = WebSocketService.getInstance()
