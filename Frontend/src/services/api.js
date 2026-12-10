const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL

if (!configuredApiBaseUrl && import.meta.env.PROD) {
  throw new Error('VITE_API_BASE_URL must be configured for production builds.')
}

const API_BASE_URL = (
  configuredApiBaseUrl || 'http://localhost:3000/api'
).replace(/\/+$/, '')

if (import.meta.env.PROD) {
  if (API_BASE_URL !== '/api') {
    let apiUrl
    try {
      apiUrl = new URL(API_BASE_URL)
    } catch {
      throw new Error('VITE_API_BASE_URL must be /api or an absolute URL.')
    }
    if (
      apiUrl.protocol !== 'https:' ||
      !apiUrl.pathname.replace(/\/+$/, '').endsWith('/api')
    ) {
      throw new Error('VITE_API_BASE_URL must be /api or an HTTPS backend URL ending in /api.')
    }
  }
}

let refreshPromise

export class ApiError extends Error {
  constructor(message, status, errors = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

async function readPayload(response) {
  if (response.status === 204) return null

  const contentType = response.headers.get('content-type') || ''
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ApiError(
      `The API returned an unexpected response (${response.status}). Check the backend URL and deployment.`,
      response.status,
    )
  }

  try {
    return await response.json()
  } catch {
    throw new ApiError(
      `The API returned invalid JSON (${response.status}).`,
      response.status,
    )
  }
}

function notifySessionExpired() {
  window.dispatchEvent(new Event('fixit:session-expired'))
}

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      })
      const payload = await readPayload(response)

      if (response.status === 401) {
        notifySessionExpired()
        return false
      }

      if (!response.ok || payload?.success === false) {
        throw new ApiError(
          payload?.message || `Request failed with status ${response.status}.`,
          response.status,
          payload?.errors || [],
        )
      }

      return true
    })().finally(() => {
      refreshPromise = undefined
    })
  }

  return refreshPromise
}

async function sendRequest(path, options, allowRefresh) {
  const headers = new Headers(options.headers || {})
  const requestOptions = {
    ...options,
    credentials: 'include',
    headers,
  }

  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
    requestOptions.body = JSON.stringify(options.body)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, requestOptions)
  const payload = await readPayload(response)

  const authRoute = ['/auth/login', '/auth/logout', '/auth/refresh'].includes(
    path.split('?')[0],
  )
  if (response.status === 401 && allowRefresh && !authRoute) {
    if (await refreshSession()) {
      return sendRequest(path, options, false)
    }
  }

  if (!response.ok || payload?.success === false) {
    throw new ApiError(
      payload?.message || `Request failed with status ${response.status}.`,
      response.status,
      payload?.errors || [],
    )
  }

  return payload?.data ?? payload
}

export function apiRequest(path, options = {}) {
  return sendRequest(path, options, true)
}
