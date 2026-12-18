import axios from 'axios'
import { loadJSON, removeKey, saveJSON } from '../lib/storage'

const baseURL = import.meta.env.VITE_API_URL || '/api'
const TOKEN_KEY = 'freshcart_tokens'

// Tokens live in localStorage so a login survives a page reload. Trade-off:
// any XSS bug could read them, so keep dependencies updated and never render
// untrusted HTML (React escapes by default).
export const tokenStore = {
  get: () => loadJSON(TOKEN_KEY, null),
  set: (tokens) => saveJSON(TOKEN_KEY, tokens),
  clear: () => removeKey(TOKEN_KEY),
}

const api = axios.create({ baseURL, timeout: 20000 })

api.interceptors.request.use((config) => {
  const tokens = tokenStore.get()
  if (tokens?.access) config.headers.Authorization = `Bearer ${tokens.access}`
  return config
})

let refreshing = null

async function refreshTokens() {
  const tokens = tokenStore.get()
  const { data } = await axios.post(`${baseURL}/auth/refresh/`, { refresh: tokens.refresh })
  tokenStore.set({ access: data.access, refresh: data.refresh || tokens.refresh })
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const tokens = tokenStore.get()
    const isAuthEndpoint = /\/auth\/(login|register|refresh)\//.test(original?.url || '')

    if (error.response?.status === 401 && tokens?.refresh && !original._retried && !isAuthEndpoint) {
      original._retried = true
      try {
        // One refresh at a time, even if several requests fail together.
        refreshing ??= refreshTokens().finally(() => {
          refreshing = null
        })
        await refreshing
        return api(original)
      } catch {
        tokenStore.clear()
        window.dispatchEvent(new Event('freshcart:session-expired'))
      }
    }
    return Promise.reject(error)
  },
)

const get = (url, params) => api.get(url, { params }).then((r) => r.data)
const post = (url, body) => api.post(url, body).then((r) => r.data)

// --- catalogue (public) ---
export const getConfig = () => get('config/')
export const getCategories = () => get('categories/')
export const getBrands = () => get('brands/')
export const getProducts = (params) => get('products/', params)
export const getProduct = (id) => get(`products/${id}/`)
export const getProductsByIds = (ids) =>
  ids.length ? get('products/', { ids: ids.join(','), page_size: 100 }).then((d) => d.results) : Promise.resolve([])

// --- accounts ---
export const registerUser = (body) => post('auth/register/', body)
export const loginUser = (body) => post('auth/login/', body)
export const logoutUser = (refresh) => post('auth/logout/', { refresh })
export const getMe = () => get('auth/me/')
export const updateMe = (body) => api.patch('auth/me/', body).then((r) => r.data)
export const changePassword = (body) => post('auth/change-password/', body)

// --- orders & payments ---
export const createOrder = (body) => post('orders/', body)
export const getOrders = (page = 1) => get('orders/', { page })
export const getOrder = (id) => get(`orders/${id}/`)
export const cancelOrder = (id) => post(`orders/${id}/cancel/`)
export const startPayment = (orderId) => post('payments/checkout/', { order: orderId })
export const verifyPayment = (body) => post('payments/verify/', body)

export default api
