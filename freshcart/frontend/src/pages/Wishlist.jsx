import { EmptyState, ErrorState } from '../components/States'
import ProductGrid, { SkeletonGrid } from '../components/ProductGrid'
import { useWishlist } from '../context/WishlistContext'
import { useAsync } from '../lib/useAsync'
import { useTitle } from '../lib/useTitle'
import { getProductsByIds } from '../services/api'

export default function Wishlist() {
  useTitle('Wishlist')
  const { ids } = useWishlist()
  // Fetched once per visit; removing a heart hides the card immediately below.
  const { data, error, loading, reload } = useAsync(() => getProductsByIds(ids), 'wishlist')
  const products = (data || []).filter((p) => ids.includes(p.id))

  return (
    <>
      <h1>Wishlist</h1>
      {ids.length === 0 ? (
        <EmptyState title="Nothing saved yet" text="Tap the heart on any product to keep it here for later." actionLabel="Browse the shop" to="/products" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <SkeletonGrid count={Math.min(ids.length, 4)} />
      ) : products.length === 0 ? (
        <EmptyState title="Your saved items are no longer available" actionLabel="Browse the shop" to="/products" />
      ) : (
        <ProductGrid products={products} />
      )}
    </>
  )
}
