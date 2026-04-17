import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

// ── Types ────────────────────────────────────────────────────────────

interface UseExternalApiOptions {
  /** Integration code, e.g. 'stripe', 'github', 'shopify' */
  integrationCode: string
  /** External API endpoint path, e.g. '/customers', '/repos' */
  endpoint: string
  /** Buildlish auth token for the proxy request */
  token: string
  /** Query parameters to pass through to the external API */
  params?: Record<string, any>
  /** Whether the query is enabled (defaults to true) */
  enabled?: boolean
  /** Stale time in ms — how long before a refetch (defaults to 30s) */
  staleTime?: number
  /** Retry count on failure (defaults to 1) */
  retry?: number
}

interface UseExternalMutationOptions {
  /** Integration code, e.g. 'stripe', 'github' */
  integrationCode: string
  /** Buildlish auth token */
  token: string
  /** Optional: invalidate specific endpoint caches on success */
  invalidateEndpoints?: string[]
}

interface ExternalMutationVars {
  /** The external API endpoint path */
  endpoint: string
  /** HTTP method */
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  /** Request body payload */
  data?: any
  /** Optional extra headers */
  headers?: Record<string, string>
}

interface ProxyResponse<T = any> {
  success: boolean
  data: T
  meta?: {
    statusCode: number
    duration: number
    endpoint: string
  }
  error?: {
    code: string
    message: string
    statusCode?: number
    response?: any
  }
}

// ── Query Hook ───────────────────────────────────────────────────────

/**
 * Fetch data from an external API through a configured Buildlish integration.
 * The request is proxied through the Buildlish server (which holds the API keys),
 * so no external credentials are exposed to the browser.
 *
 * @example
 * ```tsx
 * const { data, isLoading } = useExternalApi({
 *   integrationCode: 'stripe',
 *   endpoint: '/v1/customers',
 *   token: authToken,
 *   params: { limit: 20 },
 * })
 * ```
 */
export function useExternalApi<T = any>({
  integrationCode,
  endpoint,
  token,
  params,
  enabled = true,
  staleTime = 30_000,
  retry = 1,
}: UseExternalApiOptions) {
  return useQuery<T>({
    queryKey: ['external', integrationCode, endpoint, params],
    queryFn: async ({ signal }) => {
      const res = await fetch('/api/admin/integrations/proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          integrationCode,
          endpoint,
          method: 'GET',
          params,
        }),
        signal,
      })

      if (!res.ok) {
        const errorBody = await res.json().catch(() => null)
        const message = errorBody?.error?.message || `External API call failed (${res.status})`
        throw new Error(message)
      }

      const json: ProxyResponse<T> = await res.json()
      if (!json.success) {
        throw new Error(json.error?.message || 'External API returned an error')
      }

      return json.data
    },
    enabled: enabled && !!token && !!integrationCode && !!endpoint,
    staleTime,
    retry,
  })
}

// ── Mutation Hook ────────────────────────────────────────────────────

/**
 * Mutate data on an external API through a configured integration.
 * Automatically invalidates related external API query caches on success.
 *
 * @example
 * ```tsx
 * const mutation = useExternalMutation({
 *   integrationCode: 'stripe',
 *   token: authToken,
 * })
 *
 * await mutation.mutateAsync({
 *   endpoint: '/v1/customers',
 *   method: 'POST',
 *   data: { email: 'user@example.com', name: 'Jane Doe' },
 * })
 * ```
 */
export function useExternalMutation<T = any>({
  integrationCode,
  token,
  invalidateEndpoints,
}: UseExternalMutationOptions) {
  const qc = useQueryClient()

  return useMutation<T, Error, ExternalMutationVars>({
    mutationFn: async ({ endpoint, method, data, headers }: ExternalMutationVars) => {
      const res = await fetch('/api/admin/integrations/proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          integrationCode,
          endpoint,
          method,
          body: data,
          headers,
        }),
      })

      if (!res.ok) {
        const errorBody = await res.json().catch(() => null)
        const message = errorBody?.error?.message || `External API mutation failed (${res.status})`
        throw new Error(message)
      }

      const json: ProxyResponse<T> = await res.json()
      if (!json.success) {
        throw new Error(json.error?.message || 'External API mutation returned an error')
      }

      return json.data
    },
    onSuccess: () => {
      // Invalidate the integration's cached queries
      if (invalidateEndpoints && invalidateEndpoints.length > 0) {
        for (const ep of invalidateEndpoints) {
          qc.invalidateQueries({ queryKey: ['external', integrationCode, ep] })
        }
      } else {
        // Invalidate all cached queries for this integration
        qc.invalidateQueries({ queryKey: ['external', integrationCode] })
      }
    },
  })
}

// ── Discovery Hook ───────────────────────────────────────────────────

interface UseDiscoverEndpointsOptions {
  baseUrl: string
  authType?: string
  token?: string
  apiKey?: string
  apiKeyHeader?: string
  headers?: Record<string, string>
  buildlishToken: string
  enabled?: boolean
}

/**
 * Discover available endpoints on an external API.
 * Calls the Buildlish inferencer discovery endpoint.
 *
 * @example
 * ```tsx
 * const { data: endpoints, isLoading } = useDiscoverEndpoints({
 *   baseUrl: 'https://jsonplaceholder.typicode.com',
 *   buildlishToken: authToken,
 * })
 * ```
 */
export function useDiscoverEndpoints({
  baseUrl,
  authType,
  token,
  apiKey,
  apiKeyHeader,
  headers,
  buildlishToken,
  enabled = true,
}: UseDiscoverEndpointsOptions) {
  return useQuery<string[]>({
    queryKey: ['inferencer', 'discover', baseUrl],
    queryFn: async ({ signal }) => {
      const res = await fetch('/api/admin/inferencer/discover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${buildlishToken}`,
        },
        body: JSON.stringify({ baseUrl, authType, token, apiKey, apiKeyHeader, headers }),
        signal,
      })

      if (!res.ok) throw new Error('Endpoint discovery failed')
      const json = await res.json()
      return json.data?.endpoints ?? []
    },
    enabled: enabled && !!baseUrl && !!buildlishToken,
    staleTime: 5 * 60_000, // 5 min — discovery results don't change often
    retry: 0,
  })
}

// ── Inference Hook ───────────────────────────────────────────────────

interface UseInferModelsOptions {
  baseUrl: string
  endpoints: string[]
  authType?: string
  token?: string
  apiKey?: string
  apiKeyHeader?: string
  headers?: Record<string, string>
  buildlishToken: string
  enabled?: boolean
}

interface InferenceResult {
  models: Array<{
    name: string
    tableName: string
    endpoint: string
    fields: Array<{
      name: string
      type: string
      required: boolean
      label: string
      reference?: string
      enum?: string[]
      sample?: any
    }>
    sampleData: any[]
    relationships: Array<{ field: string; targetModel: string; type: 'many2one' | 'one2many' }>
  }>
  baseUrl: string
  authType: string
  stats: { endpoints: number; fields: number; relationships: number }
}

/**
 * Infer Buildlish models from external API endpoints.
 *
 * @example
 * ```tsx
 * const { data: result } = useInferModels({
 *   baseUrl: 'https://jsonplaceholder.typicode.com',
 *   endpoints: ['/users', '/posts', '/comments'],
 *   buildlishToken: authToken,
 * })
 * ```
 */
export function useInferModels({
  baseUrl,
  endpoints,
  authType,
  token,
  apiKey,
  apiKeyHeader,
  headers,
  buildlishToken,
  enabled = true,
}: UseInferModelsOptions) {
  return useQuery<InferenceResult>({
    queryKey: ['inferencer', 'infer', baseUrl, endpoints],
    queryFn: async ({ signal }) => {
      const res = await fetch('/api/admin/inferencer/infer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${buildlishToken}`,
        },
        body: JSON.stringify({ baseUrl, endpoints, authType, token, apiKey, apiKeyHeader, headers }),
        signal,
      })

      if (!res.ok) throw new Error('Model inference failed')
      const json = await res.json()
      return json.data
    },
    enabled: enabled && !!baseUrl && endpoints.length > 0 && !!buildlishToken,
    staleTime: 2 * 60_000,
    retry: 0,
  })
}

// ── Create Models Mutation ───────────────────────────────────────────

interface CreateModelsVars {
  models: InferenceResult['models']
  integrationId?: string
  createViews?: boolean
}

/**
 * Create Buildlish Maker models from inferred API schemas.
 *
 * @example
 * ```tsx
 * const createModels = useCreateInferredModels({ buildlishToken: authToken })
 * await createModels.mutateAsync({
 *   models: inferenceResult.models,
 *   createViews: true,
 * })
 * ```
 */
export function useCreateInferredModels({ buildlishToken }: { buildlishToken: string }) {
  const qc = useQueryClient()

  return useMutation<
    { created: Array<{ name: string; id: string; tableName: string }>; errors: Array<{ name: string; error: string }> },
    Error,
    CreateModelsVars
  >({
    mutationFn: async ({ models, integrationId, createViews = true }) => {
      const res = await fetch('/api/admin/inferencer/create-models', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${buildlishToken}`,
        },
        body: JSON.stringify({ models, integrationId, createViews }),
      })

      if (!res.ok) throw new Error('Failed to create models')
      const json = await res.json()
      if (!json.success) throw new Error(json.error?.message || 'Create models failed')
      return json.data
    },
    onSuccess: () => {
      // Invalidate maker model caches so the UI refreshes
      qc.invalidateQueries({ queryKey: ['model', 'maker_models'] })
      qc.invalidateQueries({ queryKey: ['inferencer'] })
    },
  })
}
