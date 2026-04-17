import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

export class HttpRequestNode implements IWorkflowNode {
  type = 'http_request'
  category = 'action' as const
  name = 'HTTP Request'
  description = 'Make an HTTP request to any URL (GET, POST, PUT, PATCH, DELETE)'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const {
      url, method = 'GET', headers = {}, body, bodyType = 'json',
      queryParams, timeout = 30000, credentialId,
    } = parameters

    if (!url) throw new Error('HTTP Request requires a URL')

    // Build headers
    const reqHeaders: Record<string, string> = { ...headers }

    // Apply credentials if provided
    if (credentialId) {
      const { CredentialVault } = await import('../../CredentialVault')
      const cred = await CredentialVault.getCredential(credentialId)
      if (cred.type === 'bearer_token') reqHeaders['Authorization'] = `Bearer ${cred.token}`
      if (cred.type === 'api_key') reqHeaders[cred.headerName || 'X-API-Key'] = cred.apiKey
      if (cred.type === 'basic_auth') reqHeaders['Authorization'] = `Basic ${Buffer.from(`${cred.username}:${cred.password}`).toString('base64')}`
    }

    // Build URL with query params
    let finalUrl = url
    if (queryParams && Object.keys(queryParams).length > 0) {
      const params = new URLSearchParams(queryParams)
      finalUrl += (url.includes('?') ? '&' : '?') + params.toString()
    }

    // Build request options
    const fetchOptions: RequestInit = {
      method: method.toUpperCase(),
      headers: reqHeaders,
    }

    if (!['GET', 'HEAD'].includes(method.toUpperCase()) && body) {
      if (bodyType === 'json') {
        reqHeaders['Content-Type'] = reqHeaders['Content-Type'] || 'application/json'
        fetchOptions.body = typeof body === 'string' ? body : JSON.stringify(body)
      } else if (bodyType === 'form') {
        fetchOptions.body = new URLSearchParams(body as any).toString()
        reqHeaders['Content-Type'] = 'application/x-www-form-urlencoded'
      } else {
        fetchOptions.body = String(body)
      }
    }

    // Execute with timeout
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeout)
    fetchOptions.signal = controller.signal

    try {
      const response = await fetch(finalUrl, fetchOptions)
      clearTimeout(timer)

      const contentType = response.headers.get('content-type') || ''
      let responseData: any

      if (contentType.includes('json')) {
        responseData = await response.json()
      } else {
        responseData = await response.text()
      }

      const responseHeaders: Record<string, string> = {}
      response.headers.forEach((val, key) => { responseHeaders[key] = val })

      return {
        items: [{
          statusCode: response.status,
          headers: responseHeaders,
          data: responseData,
          ok: response.ok,
        }],
      }
    } catch (err: any) {
      clearTimeout(timer)
      if (err.name === 'AbortError') throw new Error(`HTTP request timed out after ${timeout}ms`)
      throw err
    }
  }
}
