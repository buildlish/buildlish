import * as SecureStore from 'expo-secure-store'
import Constants from 'expo-constants'

function resolveApiBaseUrl(): string {
  // Use explicit config if set to a non-localhost value
  const configured = Constants.expoConfig?.extra?.API_BASE_URL
  if (configured && !configured.includes('localhost')) return configured

  // Auto-detect: use Expo's debugger host (works on both simulator + physical device)
  const debuggerHost = Constants.expoGoConfig?.debuggerHost
    ?? (Constants as any).manifest?.debuggerHost
  if (debuggerHost) {
    const host = debuggerHost.split(':')[0] // strip Expo's port
    return `http://${host}:3000`
  }

  return 'http://localhost:3000'
}

const API_BASE_URL = resolveApiBaseUrl()

let _token: string | null = null
let _refreshToken: string | null = null
let _locale: string = 'en_US'

export function setApiToken(token: string | null) { _token = token }
export function setApiRefreshToken(token: string | null) { _refreshToken = token }
export function setApiLocale(locale: string) { _locale = locale }
export function getApiToken() { return _token }
export function getApiBaseUrl() { return API_BASE_URL }

// --- SecureStore chunking (2KB limit per key) ---

const CHUNK_SIZE = 2000

async function secureSet(key: string, value: string) {
  if (value.length <= CHUNK_SIZE) {
    await SecureStore.setItemAsync(key, value)
    await SecureStore.deleteItemAsync(`${key}_1`).catch(() => {})
    return
  }
  const chunks = Math.ceil(value.length / CHUNK_SIZE)
  // Store chunk count in the base key
  await SecureStore.setItemAsync(key, `__chunked__${chunks}`)
  for (let i = 0; i < chunks; i++) {
    await SecureStore.setItemAsync(
      `${key}_${i}`,
      value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)
    )
  }
}

async function secureGet(key: string): Promise<string | null> {
  const base = await SecureStore.getItemAsync(key)
  if (!base) return null
  if (!base.startsWith('__chunked__')) return base

  const chunks = parseInt(base.replace('__chunked__', ''), 10)
  let result = ''
  for (let i = 0; i < chunks; i++) {
    const chunk = await SecureStore.getItemAsync(`${key}_${i}`)
    if (!chunk) return null
    result += chunk
  }
  return result
}

async function secureDelete(key: string) {
  const base = await SecureStore.getItemAsync(key)
  if (base?.startsWith('__chunked__')) {
    const chunks = parseInt(base.replace('__chunked__', ''), 10)
    for (let i = 0; i < chunks; i++) {
      await SecureStore.deleteItemAsync(`${key}_${i}`).catch(() => {})
    }
  }
  await SecureStore.deleteItemAsync(key).catch(() => {})
}

// --- Token persistence ---

export async function persistTokens(token: string, refreshToken?: string) {
  await secureSet('authToken', token)
  if (refreshToken) {
    await secureSet('refreshToken', refreshToken)
  }
  _token = token
  _refreshToken = refreshToken || null
}

export async function loadPersistedTokens(): Promise<boolean> {
  const token = await secureGet('authToken')
  const refresh = await secureGet('refreshToken')
  if (token) {
    _token = token
    _refreshToken = refresh
    return true
  }
  return false
}

export async function clearPersistedTokens() {
  await secureDelete('authToken')
  await secureDelete('refreshToken')
  _token = null
  _refreshToken = null
}

// --- API client ---

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

async function attemptRefresh(): Promise<boolean> {
  if (!_refreshToken) return false
  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: _refreshToken }),
    })
    if (res.ok) {
      const data = await res.json()
      const newToken = data.data?.token || data.token
      if (newToken) {
        await persistTokens(newToken, data.data?.refreshToken || _refreshToken!)
        return true
      }
    }
  } catch {}
  return false
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${path}`
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Locale': _locale,
    ...(options.headers as Record<string, string> || {}),
  }

  if (_token) {
    headers['Authorization'] = `Bearer ${_token}`
  }

  const response = await fetch(url, { ...options, headers })

  if (response.status === 401 && _refreshToken) {
    const refreshed = await attemptRefresh()
    if (refreshed) {
      headers['Authorization'] = `Bearer ${_token}`
      const retryResponse = await fetch(url, { ...options, headers })
      if (!retryResponse.ok) {
        throw new ApiError(retryResponse.status, await retryResponse.text())
      }
      return retryResponse.json()
    }
    throw new ApiError(401, 'Session expired')
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}))
    throw new ApiError(response.status, errorBody?.error?.message || response.statusText)
  }

  return response.json()
}
