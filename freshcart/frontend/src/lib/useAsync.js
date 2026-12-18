import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Run an async function whenever `key` changes.
 *   const { data, error, loading, reload } = useAsync(() => getProduct(id), id)
 * `data` keeps the previous result while the next one loads, so lists don't flash empty.
 */
export function useAsync(fn, key) {
  const fnRef = useRef(fn)
  const [nonce, setNonce] = useState(0)
  const [state, setState] = useState({ requestKey: null, data: null, error: null })
  const requestKey = `${key}:${nonce}`

  useEffect(() => {
    fnRef.current = fn
  })

  useEffect(() => {
    let cancelled = false
    fnRef.current().then(
      (data) => !cancelled && setState({ requestKey, data, error: null }),
      (error) => !cancelled && setState((prev) => ({ requestKey, data: prev.data, error })),
    )
    return () => {
      cancelled = true
    }
  }, [requestKey])

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  return {
    data: state.data,
    error: state.requestKey === requestKey ? state.error : null,
    loading: state.requestKey !== requestKey,
    reload,
  }
}
