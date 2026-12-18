import { createContext, useContext, useMemo } from 'react'
import { getBrands, getCategories, getConfig } from '../services/api'
import { useAsync } from '../lib/useAsync'
import { DEFAULT_MAX_QTY } from '../lib/cart'

const StoreContext = createContext(null)

// Used until (or if) the server's settings can't be loaded, so the cart still
// shows sensible numbers. The server always has the final say at checkout.
const FALLBACK_CONFIG = {
  store_name: 'FreshCart',
  delivery_fee: '40.00',
  free_delivery_threshold: '499.00',
  max_qty_per_item: DEFAULT_MAX_QTY,
  online_payments_enabled: false,
  unpaid_order_expiry_minutes: 30,
}

export function StoreProvider({ children }) {
  const configState = useAsync(getConfig, 'config')
  const categoryState = useAsync(getCategories, 'categories')
  const brandState = useAsync(getBrands, 'brands')  
  const value = useMemo(
    () => ({
      config: configState.data || FALLBACK_CONFIG,
      categories: categoryState.data || [],
      brands: brandState.data || [],    
      categoriesLoading: categoryState.loading,
      categoriesError: categoryState.error,
      reloadCategories: categoryState.reload,
    }),
    [configState.data, categoryState.data, brandState.data, categoryState.loading, categoryState.error, categoryState.reload],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export const useStore = () => useContext(StoreContext)
