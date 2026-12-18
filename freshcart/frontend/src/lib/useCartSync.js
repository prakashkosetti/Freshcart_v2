import { useEffect, useState } from 'react'
import { useCart } from '../context/CartContext'
import { getProductsByIds } from '../services/api'

/**
 * On mount (and when the set of products in the cart changes) refresh the
 * cart's prices and stock from the server. Returns notes about any changes.
 */
export function useCartSync() {
  const { items, syncProducts } = useCart()
  const [notes, setNotes] = useState([])
  const idsKey = items.map((i) => i.id).sort((a, b) => a - b).join(',')

  useEffect(() => {
    if (!idsKey) return undefined
    let cancelled = false
    getProductsByIds(idsKey.split(',').map(Number)).then(
      (products) => {
        if (cancelled) return
        const changes = syncProducts(products)
        if (changes.length) setNotes((previous) => [...new Set([...previous, ...changes])])
      },
      () => {}, // offline? keep showing what we have; the server re-checks at checkout
    )
    return () => {
      cancelled = true
    }
  }, [idsKey, syncProducts])

  return { notes, dismissNotes: () => setNotes([]) }
}
