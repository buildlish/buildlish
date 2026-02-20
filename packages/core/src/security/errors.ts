export class AccessDeniedError extends Error {
  statusCode = 403
  code = 'ACCESS_DENIED'

  constructor(message: string) {
    super(message)
    this.name = 'AccessDeniedError'
  }
}

export class RecordNotFoundError extends Error {
  statusCode = 404
  code = 'NOT_FOUND'

  constructor(message = 'Record not found') {
    super(message)
    this.name = 'RecordNotFoundError'
  }
}

export class ApiValidationError extends Error {
  statusCode = 400
  code = 'VALIDATION_ERROR'
  details?: Record<string, string>

  constructor(message: string, details?: Record<string, string>) {
    super(message)
    this.name = 'ApiValidationError'
    this.details = details
  }
}

export class ImmutableRecordError extends Error {
  statusCode = 400
  code = 'IMMUTABLE_RECORD'

  constructor(message: string) {
    super(message)
    this.name = 'ImmutableRecordError'
  }
}
