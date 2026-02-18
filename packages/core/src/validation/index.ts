import { z, ZodSchema, ZodError } from 'zod'

export interface ValidationResult<T> {
  success: boolean
  data?: T
  errors?: Record<string, string[]>
}

export class Validator {
  static validate<T>(
    schema: ZodSchema<T>,
    data: unknown
  ): ValidationResult<T> {
    try {
      const validated = schema.parse(data)
      return {
        success: true,
        data: validated
      }
    } catch (error) {
      if (error instanceof ZodError) {
        const errors: Record<string, string[]> = {}

        for (const issue of error.issues) {
          const path = issue.path.join('.')
          if (!errors[path]) {
            errors[path] = []
          }
          errors[path].push(issue.message)
        }

        return {
          success: false,
          errors
        }
      }

      throw error
    }
  }

  static async validateAsync<T>(
    schema: ZodSchema<T>,
    data: unknown
  ): Promise<ValidationResult<T>> {
    try {
      const validated = await schema.parseAsync(data)
      return {
        success: true,
        data: validated
      }
    } catch (error) {
      if (error instanceof ZodError) {
        const errors: Record<string, string[]> = {}

        for (const issue of error.issues) {
          const path = issue.path.join('.')
          if (!errors[path]) {
            errors[path] = []
          }
          errors[path].push(issue.message)
        }

        return {
          success: false,
          errors
        }
      }

      throw error
    }
  }

  static partial<T>(schema: ZodSchema<T>): ZodSchema<Partial<T>> {
    return (schema as any).partial()
  }

  static required<T>(schema: ZodSchema<T>): ZodSchema<T> {
    return (schema as any).required()
  }

  static array<T>(schema: ZodSchema<T>): ZodSchema<T[]> {
    return z.array(schema)
  }

  static union<T extends [ZodSchema, ...ZodSchema[]]>(
    schemas: T
  ): ZodSchema {
    return z.union(schemas as any)
  }

  static intersection<T, U>(
    schema1: ZodSchema<T>,
    schema2: ZodSchema<U>
  ): ZodSchema<T & U> {
    return z.intersection(schema1, schema2)
  }
}

export const commonSchemas = {
  uuid: z.string().uuid(),
  email: z.string().email(),
  url: z.string().url(),
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/),

  password: z.string()
    .min(8)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
      'Password must contain uppercase, lowercase, number and special character'),

  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),

  color: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/),

  dateString: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),

  timeString: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),

  ipAddress: z.string().ip(),

  macAddress: z.string().regex(/^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/),

  creditCard: z.string().regex(/^\d{13,19}$/),

  base64: z.string().regex(/^[A-Za-z0-9+/]*={0,2}$/),

  jwt: z.string().regex(/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/),

  username: z.string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/),

  positiveInt: z.number().int().positive(),

  positiveFloat: z.number().positive(),

  percentage: z.number().min(0).max(100),

  latitude: z.number().min(-90).max(90),

  longitude: z.number().min(-180).max(180),

  port: z.number().int().min(1).max(65535),

  pagination: z.object({
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(20),
    sort: z.string().optional(),
    order: z.enum(['asc', 'desc']).default('asc')
  }),

  dateRange: z.object({
    start: z.date(),
    end: z.date()
  }).refine(data => data.start <= data.end, {
    message: 'Start date must be before end date'
  }),

  address: z.object({
    street: z.string(),
    city: z.string(),
    state: z.string(),
    country: z.string(),
    postalCode: z.string(),
    coordinates: z.object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180)
    }).optional()
  }),

  money: z.object({
    amount: z.number(),
    currency: z.string().length(3)
  }),

  file: z.object({
    name: z.string(),
    size: z.number().positive(),
    type: z.string(),
    url: z.string().url().optional(),
    data: z.string().optional()
  })
}

export const createSchema = <T extends Record<string, any>>(
  shape: T
): ZodSchema => {
  return z.object(shape)
}

export const extendSchema = <T, U>(
  baseSchema: ZodSchema<T>,
  extension: U
): ZodSchema<T & U> => {
  return (baseSchema as any).extend(extension as any)
}

export const sanitizers = {
  trim: (value: string): string => value.trim(),

  lowercase: (value: string): string => value.toLowerCase(),

  uppercase: (value: string): string => value.toUpperCase(),

  removeHtml: (value: string): string => {
    return value.replace(/<[^>]*>/g, '')
  },

  escapeHtml: (value: string): string => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
      '/': '&#x2F;'
    }
    return value.replace(/[&<>"'/]/g, s => map[s] || s)
  },

  normalizeEmail: (email: string): string => {
    return email.toLowerCase().trim()
  },

  normalizePhone: (phone: string): string => {
    return phone.replace(/[^0-9+]/g, '')
  },

  slugify: (text: string): string => {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }
}

export { z } from 'zod'
export type { ZodSchema, ZodError } from 'zod'