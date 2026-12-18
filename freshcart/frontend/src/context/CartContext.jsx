import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  addItem, applyStockProblems, cartCount, cartSubtotal, removeItem, setQuantity, syncWithProducts,
} from '../lib/cart'
import { loadJSON, saveJSON } from '../lib/storage'
import { useStore } from './StoreContext'

const CART_KEY = 'freshcart_cart_v2'
const CartContext = createContext(null)

function loadCart() {
  const saved = loadJSON(CART_KEY, [])
  // Ignore anything that doesn't look like our cart (e.g. old versions).
  return Array.isArray(saved)
    ? saved.filter((i) => i && Number.isInteger(i.id) && Number.isInteger(i.quantity) && i.quantity > 0)
    : []
}

export function CartProvider({ children }) {
  const { config } = useStore()
  const maxQty = config.max_qty_per_item
  const [items, setItems] = useState(loadCart)

  const itemsRef = useRef(items)

  useEffect(() => {
    itemsRef.current = items
    saveJSON(CART_KEY, items)
  }, [items])

  const add = useCallback(
    (product, quantity = 1) => setItems((current) => addItem(current, product, quantity, maxQty)),
    [maxQty],
  )
  const setQty = useCallback(
    (id, quantity) => setItems((current) => setQuantity(current, id, quantity, maxQty)),
    [maxQty],
  )
  const remove = useCallback((id) => setItems((current) => removeItem(current, id)), [])
  const clear = useCallback(() => setItems([]), [])

  /** Refresh prices/stock from the server; returns notes about what changed. */
  const syncProducts = useCallback(
    (products) => {
      const current = itemsRef.current
      const result = syncWithProducts(current, products, maxQty)
      if (result.notes.length || result.items.length !== current.length) setItems(result.items)
      return result.notes
    },
    [maxQty],
  )
  const applyProblems = useCallback(
    (problems) => setItems((current) => applyStockProblems(current, problems, maxQty)),
    [maxQty],
  )

  const value = useMemo(
    () => ({
      items,
      count: cartCount(items),
      subtotal: cartSubtotal(items),
      quantityOf: (id) => items.find((i) => i.id === id)?.quantity || 0,
      add, setQty, remove, clear, syncProducts, applyProblems,
    }),
    [items, add, setQty, remove, clear, syncProducts, applyProblems],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export const useCart = () => useContext(CartContext)
