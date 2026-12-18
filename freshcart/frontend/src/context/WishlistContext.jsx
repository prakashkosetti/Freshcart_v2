import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { loadJSON, saveJSON } from '../lib/storage'

const WISHLIST_KEY = 'freshcart_wishlist_v2'
const WishlistContext = createContext(null)

export function WishlistProvider({ children }) {
  const [ids, setIds] = useState(() => {
    const saved = loadJSON(WISHLIST_KEY, [])
    return Array.isArray(saved) ? saved.filter(Number.isInteger) : []
  })

  useEffect(() => {
    saveJSON(WISHLIST_KEY, ids)
  }, [ids])

  const toggle = useCallback(
    (id) => setIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id])),
    [],
  )

  const value = useMemo(() => ({ ids, toggle, has: (id) => ids.includes(id) }), [ids, toggle])
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export const useWishlist = () => useContext(WishlistContext)
