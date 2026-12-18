import Price from '../components/Price'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { HeartIcon } from '../components/Icons'
import { ProductImage } from '../components/ProductCard'
import QuantityStepper from '../components/QuantityStepper'
import { EmptyState, ErrorState } from '../components/States'
import { useCart } from '../context/CartContext'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import { useWishlist } from '../context/WishlistContext'
import { formatMoney } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useTitle } from '../lib/useTitle'
import { getProduct } from '../services/api'

function ProductView({ product }) {
  const cart = useCart()
  const wishlist = useWishlist()
  const toast = useToast()
  const { config } = useStore()
  const [quantity, setQuantity] = useState(1)
  const max = Math.min(product.stock, config.max_qty_per_item)
  const inCart = cart.quantityOf(product.id)
  const saved = wishlist.has(product.id)
  useTitle(product.name)

  return (
    <article className="detail">
      <ProductImage product={product} className="detail-media" />
      <div className="detail-info">
                 <p className="meta">
          {product.brand && <><Link to={`/products?brand=${product.brand}`}>{product.brand_name}</Link> · </>}
          <Link to={`/products?category=${product.category}`}>{product.category_name}</Link>
        </p>
        <h1>{product.name}</h1>
        {product.sizes?.length > 1 ? (
          <div className="chips sizes" role="group" aria-label="Pack size">
            {product.sizes.map((size) => (
              <Link key={size.id} to={`/products/${size.id}`} replace
                className={`chip ${size.id === product.id ? 'is-active' : ''}`}
                aria-current={size.id === product.id ? 'true' : undefined}>
                {size.unit || 'Standard'} · {formatMoney(size.price)}{!size.in_stock && ' (sold out)'}
              </Link>
            ))}
          </div>
        ) : (
          product.unit && <p className="meta">{product.unit}</p>
        )}
        <Price product={product} large />
        {product.description && <p className="description">{product.description}</p>}

        {product.in_stock ? (
          <>
            <p className={product.stock <= 5 ? 'low-stock' : 'in-stock'}>
              {product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}
            </p>
            <div className="buy-row">
              <QuantityStepper value={quantity} max={max} label={product.name} onChange={(q) => setQuantity(Math.max(1, q))} />
              <button type="button" className="btn" onClick={() => {
                cart.add(product, quantity)
                toast.success(`${quantity} × ${product.name} added to your cart.`)
              }}>
                Add to cart
              </button>
              <button type="button" className={`btn btn-ghost btn-icon ${saved ? 'is-on' : ''}`} aria-pressed={saved}
                onClick={() => wishlist.toggle(product.id)} aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}>
                <HeartIcon filled={saved} />
              </button>
            </div>
            {inCart > 0 && <p className="hint">You have {inCart} in your cart. <Link to="/cart">View cart</Link></p>}
          </>
        ) : (
          <p className="badge badge-cancelled">Out of stock</p>
        )}
      </div>
    </article>
  )
}

export default function ProductDetail() {
  const { id } = useParams()
  const { data, error, loading, reload } = useAsync(() => getProduct(id), id)

  if (error?.response?.status === 404) {
    return <EmptyState title="We couldn’t find that product" text="It may have been removed." actionLabel="Back to the shop" to="/products" />
  }
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (loading || !data) return <div className="detail"><div className="media skeleton detail-media" /><div className="detail-info"><div className="skeleton line" /><div className="skeleton line short" /></div></div>
  return <ProductView key={data.id} product={data} />
}
