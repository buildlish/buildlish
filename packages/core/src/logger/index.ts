import winston from 'winston'

const { combine, timestamp, errors, json, printf, colorize } = winston.format

const customFormat = printf(({ level, message, timestamp, ...metadata }) => {
  let msg = `${timestamp} [${level}]: ${message}`

  if (Object.keys(metadata).length > 0) {
    msg += ` ${JSON.stringify(metadata)}`
  }

  return msg
})

class Logger {
  private logger: winston.Logger

  constructor() {
    const isDevelopment = process.env.NODE_ENV !== 'production'

    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        errors({ stack: true })
      ),
      transports: [
        new winston.transports.Console({
          format: isDevelopment
            ? combine(colorize(), customFormat)
            : json()
        })
      ]
    })

    if (process.env.LOG_TO_FILE === 'true') {
      this.logger.add(
        new winston.transports.File({
          filename: 'logs/error.log',
          level: 'error',
          format: json()
        })
      )

      this.logger.add(
        new winston.transports.File({
          filename: 'logs/combined.log',
          format: json()
        })
      )
    }
  }

  info(message: string, meta?: any) {
    this.logger.info(message, meta)
  }

  error(message: string, error?: any) {
    if (error instanceof Error) {
      this.logger.error(message, {
        error: error.message,
        stack: error.stack
      })
    } else {
      this.logger.error(message, error)
    }
  }

  warn(message: string, meta?: any) {
    this.logger.warn(message, meta)
  }

  debug(message: string, meta?: any) {
    this.logger.debug(message, meta)
  }

  verbose(message: string, meta?: any) {
    this.logger.verbose(message, meta)
  }

  http(message: string, meta?: any) {
    this.logger.http(message, meta)
  }

  child(meta: any) {
    return this.logger.child(meta)
  }
}

export const logger = new Logger()
export { Logger }