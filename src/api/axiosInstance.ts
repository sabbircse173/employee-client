import axios from 'axios'

const BASE_URL = 'http://localhost:8080'

// Singleton used across the entire app
const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true, // sends HttpOnly cookie on every request
})

// These are set once during app bootstrap (see AuthContext)
let _getAccessToken: (() => string | null) | null = null
let _setAccessToken: ((token: string | null) => void) | null = null
let _onLogout: (() => void) | null = null

export function configureInterceptors(
  getAccessToken: () => string | null,
  setAccessToken: (token: string | null) => void,
  onLogout: () => void
) {
  _getAccessToken = getAccessToken
  _setAccessToken = setAccessToken
  _onLogout = onLogout
}

// Request interceptor — attach Bearer token to every outgoing request
api.interceptors.request.use((config) => {
  const token = _getAccessToken?.()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Track whether a refresh is already in-flight to avoid parallel refresh calls
let isRefreshing = false
let failedQueue: Array<{
  resolve: (value: unknown) => void
  reject: (reason?: unknown) => void
}> = []

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)))
  failedQueue = []
}

// Response interceptor — silent token refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    // Only intercept 401 on non-auth endpoints and non-retried requests
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/api/auth/')
    ) {
      if (isRefreshing) {
        // Queue this request until the ongoing refresh completes
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            return api(originalRequest)
          })
          .catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        // Cookie is sent automatically — no body needed
        const res = await axios.post(
          `${BASE_URL}/api/auth/refresh`,
          {},
          { withCredentials: true }
        )
        const newToken: string = res.data.accessToken
        _setAccessToken?.(newToken)
        processQueue(null, newToken)
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError, null)
        _setAccessToken?.(null)
        _onLogout?.()
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

export default api