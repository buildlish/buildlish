import { graphql, printSchema } from 'graphql'
import { buildDynamicSchema } from './SchemaFactory'

export interface GraphQLRequest {
  query: string
  variables?: Record<string, any>
  operationName?: string
}

export interface GraphQLResponse {
  data?: any
  errors?: Array<{ message: string; locations?: any[]; path?: any[] }>
}

export async function executeGraphQL(request: GraphQLRequest): Promise<GraphQLResponse> {
  const schema = buildDynamicSchema()
  const result = await graphql({
    schema,
    source: request.query,
    variableValues: request.variables,
    operationName: request.operationName,
  })
  return result as GraphQLResponse
}

export function getSchemaSDL(): string {
  const schema = buildDynamicSchema()
  return printSchema(schema)
}
