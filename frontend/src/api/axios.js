import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// ── Request interceptor ─────────────────────────────────────────────────────
// Automatically attach the Sanctum token to every outgoing request.
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// ── Response interceptor (fix 5.1) ─────────────────────────────────────────
// Handles auth failures globally so every page doesn't need its own 401 logic.
api.interceptors.response.use(
  // ✅ Successful response — pass straight through
  (response) => response,

  // ❌ Error response — handle by status code
  (error) => {
    const status  = error.response?.status
    const url     = error.config?.url || ''

    // Public routes that are allowed to receive 401/422 without a redirect.
    // These are the auth endpoints themselves — a wrong password returns 422,
    // and that's expected behaviour, not a session expiry.
    const isPublicRoute = [
      '/login',
      '/register',
      '/forgot-password',
      '/reset-password',
    ].some(path => url.endsWith(path))

    if (!isPublicRoute) {
      if (status === 401) {
        // Token has expired or been revoked.
        // Clear everything and force the user back to login.
        localStorage.clear()
        window.location.href = '/login'
        return Promise.reject(error)
      }

      if (status === 403) {
        // The token is valid but the role doesn't match.
        // This means the user's session is stale (e.g. role was changed server-side).
        // Clear and redirect — don't leave them on a broken page.
        localStorage.clear()
        window.location.href = '/login'
        return Promise.reject(error)
      }
    }

    if (!error.response) {
      // Network error — server is unreachable or request was cancelled.
      // Attach a clear human-readable message so catch blocks can display it.
      error.userMessage = 'Cannot reach the server. Please check your connection and try again.'
    }

    return Promise.reject(error)
  }
)

export default api
