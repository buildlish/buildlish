import {
  GraphQLSchema,
  GraphQLObjectType,
  GraphQLString,
  GraphQLInt,
  GraphQLFloat,
  GraphQLBoolean,
  GraphQLID,
  GraphQLList,
  GraphQLNonNull,
  GraphQLScalarType,
  Kind,
  type GraphQLFieldConfigMap,
  type GraphQLOutputType,
  type ValueNode,
} from 'graphql'
import { ModelRegistry } from '../model/registry'
import type { BaseModel } from '../model/BaseModel'

function parseLiteralJSON(ast: ValueNode): any {
  if (ast.kind === Kind.STRING) return JSON.parse(ast.value)
  if (ast.kind === Kind.INT) return parseInt(ast.value, 10)
  if (ast.kind === Kind.FLOAT) return parseFloat(ast.value)
  if (ast.kind === Kind.BOOLEAN) return ast.value
  if (ast.kind === Kind.NULL) return null
  if (ast.kind === Kind.OBJECT) {
    const obj: Record<string, any> = {}
    for (const field of ast.fields) {
      obj[field.name.value] = parseLiteralJSON(field.value)
    }
    return obj
  }
  if (ast.kind === Kind.LIST) {
    return ast.values.map((v) => parseLiteralJSON(v))
  }
  return null
}

// Custom scalar for JSON
const GraphQLJSON: GraphQLScalarType = new GraphQLScalarType({
  name: 'JSON',
  description: 'Arbitrary JSON value',
  serialize: (value) => value,
  parseValue: (value) => value,
  parseLiteral: parseLiteralJSON,
})

// Custom scalar for Date
const GraphQLDate: GraphQLScalarType = new GraphQLScalarType({
  name: 'Date',
  description: 'Date (ISO 8601 string)',
  serialize: (value) => (value instanceof Date ? value.toISOString() : value),
  parseValue: (value) => (typeof value === 'string' ? new Date(value) : value),
  parseLiteral: (ast) => (ast.kind === Kind.STRING ? new Date(ast.value) : null),
})

const GraphQLDateTime: GraphQLScalarType = new GraphQLScalarType({
  name: 'DateTime',
  description: 'DateTime (ISO 8601 string)',
  serialize: (value) => (value instanceof Date ? value.toISOString() : value),
  parseValue: (value) => (typeof value === 'string' ? new Date(value) : value),
  parseLiteral: (ast) => (ast.kind === Kind.STRING ? new Date(ast.value) : null),
})

function fieldTypeToGraphQL(fieldType: string): GraphQLOutputType {
  switch (fieldType) {
    case 'integer': case 'bigint': case 'smallint': case 'serial': case 'bigserial': case 'number':
      return GraphQLInt
    case 'decimal': case 'numeric': case 'real': case 'float': case 'double': case 'money':
      return GraphQLFloat
    case 'boolean':
      return GraphQLBoolean
    case 'uuid': case 'relation':
      return GraphQLID
    case 'json': case 'jsonb':
      return GraphQLJSON
    case 'date':
      return GraphQLDate
    case 'datetime': case 'timestamp': case 'timestamptz':
      return GraphQLDateTime
    default:
      return GraphQLString
  }
}

// Cache to avoid rebuilding on every request
let cachedSchema: GraphQLSchema | null = null
let cachedModelCount = 0

export function buildDynamicSchema(): GraphQLSchema {
  const models = ModelRegistry.getAllModels()

  // Return cached if model count hasn't changed
  if (cachedSchema && cachedModelCount === models.size) {
    return cachedSchema
  }

  const modelTypes = new Map<string, GraphQLObjectType>()

  // Valid GraphQL name: must match /^[_A-Za-z][_0-9A-Za-z]*$/
  const isValidName = (n: string) => /^[_A-Za-z][_0-9A-Za-z]*$/.test(n)
  const sanitizeName = (n: string) => n.replace(/[^_0-9A-Za-z]/g, '_').replace(/^([^_A-Za-z])/, '_$1')

  // First pass: create object types for each model
  for (const [tableName, ModelClass] of models) {
    const schema = (ModelClass as any).schema || {}
    let name = ModelClass.name || ''

    // Skip models with no usable name
    if (!name) {
      name = sanitizeName(tableName.charAt(0).toUpperCase() + tableName.slice(1))
    }
    if (!name || !isValidName(name)) continue

    // Avoid duplicate type names
    if ([...modelTypes.values()].some((t) => t.name === name)) continue

    const type = new GraphQLObjectType({
      name,
      fields: () => {
        const fields: GraphQLFieldConfigMap<any, any> = {
          id: { type: GraphQLID },
        }

        for (const [fieldName, def] of Object.entries(schema) as [string, any][]) {
          if (fieldName === 'id') continue
          // Skip fields with invalid GraphQL names
          const safeName = sanitizeName(fieldName)
          if (!safeName || !isValidName(safeName)) continue
          fields[safeName] = { type: fieldTypeToGraphQL(def.type) }
        }

        // Add timestamp fields if model has them
        const options = (ModelClass as any).options || {}
        if (options.timestamps !== false) {
          fields.createdAt = { type: GraphQLDateTime }
          fields.updatedAt = { type: GraphQLDateTime }
        }

        return fields
      },
    })

    modelTypes.set(tableName, type)
  }

  // Build query fields
  const queryFields: GraphQLFieldConfigMap<any, any> = {}

  for (const [tableName, ModelClass] of models) {
    const type = modelTypes.get(tableName)
    if (!type) continue

    // findById: modelName(id: ID!): Model
    queryFields[tableName.replace(/[^a-zA-Z0-9_]/g, '_')] = {
      type,
      args: { id: { type: new GraphQLNonNull(GraphQLID) } },
      resolve: async (_root, args) => {
        return (ModelClass as typeof BaseModel).findById(args.id)
      },
    }

    // findAll: all_modelName(limit, offset, where): [Model!]!
    const listName = `all_${tableName.replace(/[^a-zA-Z0-9_]/g, '_')}`
    queryFields[listName] = {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(type))),
      args: {
        limit: { type: GraphQLInt },
        offset: { type: GraphQLInt },
        where: { type: GraphQLJSON },
        orderBy: { type: GraphQLString },
      },
      resolve: async (_root, args) => {
        const options: any = {}
        if (args.limit) options.limit = args.limit
        if (args.offset) options.offset = args.offset
        if (args.orderBy) options.orderBy = args.orderBy
        if (args.where) options.where = args.where
        return (ModelClass as typeof BaseModel).findAll(options)
      },
    }

    // count: modelName_count(where): Int!
    const countName = `${tableName.replace(/[^a-zA-Z0-9_]/g, '_')}_count`
    queryFields[countName] = {
      type: new GraphQLNonNull(GraphQLInt),
      args: { where: { type: GraphQLJSON } },
      resolve: async (_root, args) => {
        return (ModelClass as typeof BaseModel).count(args.where || {})
      },
    }
  }

  // Build mutation fields
  const mutationFields: GraphQLFieldConfigMap<any, any> = {}

  for (const [tableName, ModelClass] of models) {
    const type = modelTypes.get(tableName)
    if (!type) continue
    const safeName = tableName.replace(/[^a-zA-Z0-9_]/g, '_')

    // create
    mutationFields[`create_${safeName}`] = {
      type,
      args: { input: { type: new GraphQLNonNull(GraphQLJSON) } },
      resolve: async (_root, args) => {
        return (ModelClass as typeof BaseModel).create(args.input)
      },
    }

    // update
    mutationFields[`update_${safeName}`] = {
      type,
      args: {
        id: { type: new GraphQLNonNull(GraphQLID) },
        input: { type: new GraphQLNonNull(GraphQLJSON) },
      },
      resolve: async (_root, args) => {
        return (ModelClass as typeof BaseModel).update(args.id, args.input)
      },
    }

    // delete
    mutationFields[`delete_${safeName}`] = {
      type: GraphQLBoolean,
      args: { id: { type: new GraphQLNonNull(GraphQLID) } },
      resolve: async (_root, args) => {
        await (ModelClass as typeof BaseModel).delete(args.id)
        return true
      },
    }
  }

  const schema = new GraphQLSchema({
    query: new GraphQLObjectType({
      name: 'Query',
      fields: queryFields,
    }),
    mutation: Object.keys(mutationFields).length > 0
      ? new GraphQLObjectType({
          name: 'Mutation',
          fields: mutationFields,
        })
      : undefined,
  })

  cachedSchema = schema
  cachedModelCount = models.size
  return schema
}

export function invalidateSchemaCache(): void {
  cachedSchema = null
  cachedModelCount = 0
}
