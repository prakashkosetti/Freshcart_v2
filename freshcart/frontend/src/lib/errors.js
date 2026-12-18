const FRIENDLY = {
  429: 'Too many attempts. Please wait a minute and try again.',
  500: 'Something went wrong on our side. Please try again shortly.',
  502: "We couldn't reach the payment provider. Please try again.",
  503: 'The shop is temporarily unavailable. Please try again shortly.',
}

function firstMessage(value) {
  if (Array.isArray(value)) return firstMessage(value[0])
  if (value && typeof value === 'object') return firstMessage(Object.values(value)[0])
  return value ? String(value) : ''
}

/** Turn any axios/DRF error into one sentence a shopper can act on. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback
  if (error.userMessage) return error.userMessage
  if (!error.response) return "Can't reach the server. Check your connection and try again."
  const { status, data } = error.response
  if (data && typeof data === 'object') {
    if (data.detail && typeof data.detail === 'string') {
      // simplejwt says "No active account found..." for bad logins
      if (status === 401 && /no active account/i.test(data.detail)) {
        return 'Email or password is incorrect.'
      }
      return data.detail
    }
    const msg = firstMessage(data)
    if (msg) return msg
  }
  return FRIENDLY[status] || fallback
}

/** Map DRF field errors to { field: "message" } for inline form errors. */
export function fieldErrors(error) {
  const data = error?.response?.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
  const out = {}
  for (const [key, value] of Object.entries(data)) {
    if (key === 'detail') continue
    out[key] = firstMessage(value)
  }
  return out
}
