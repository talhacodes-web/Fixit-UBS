const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD
    ? 'https://fixit-ubs-bknd.vercel.app/api'
    : 'http://localhost:3000/api')
).replace(/\/+$/, '')
let refreshPromise

export class ApiError extends Error {
  constructor(message, status, errors = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (response) => {
        const payload = response.status === 204 ? null : await response.json()
        if (response.status === 401) {
          window.dispatchEvent(new Event('fixit:session-expired'))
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
      })
      .finally(() => {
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
  const payload = response.status === 204 ? null : await response.json()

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
