import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import { useWishlist } from '../context/WishlistContext'
import { HeartIcon } from './Icons'
import Price from './Price'
import QuantityStepper from './QuantityStepper'

export function ProductImage({ product, className = '' }) {
  return (
    <div className={`media ${className}`}>
      {product.image_url ? (
        <img src={product.image_url} alt={product.name} loading="lazy" />
      ) : (
        <span className="media-fallback" aria-hidden="true">{product.name.slice(0, 1)}</span>
      )}
    </div>
  )
}

export default function ProductCard({ product }) {
  const cart = useCart()
  const wishlist = useWishlist()
  const toast = useToast()
  const { config } = useStore()
  const quantity = cart.quantityOf(product.id)
  const saved = wishlist.has(product.id)
  const max = Math.min(product.stock, config.max_qty_per_item)

  return (
    <article className="product-card">
      <button
        type="button"
        className={`heart ${saved ? 'is-on' : ''}`}
        onClick={() => {
          wishlist.toggle(product.id)
          toast.info(saved ? `Removed ${product.name} from your wishlist.` : `Saved ${product.name} to your wishlist.`)
        }}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
      >
        <HeartIcon filled={saved} />
      </button>

      <Link to={`/products/${product.id}`} className="card-link">
        <ProductImage product={product} />
        <div className="card-text">
          <p className="meta">{product.brand_name || product.category_name}</p>
          <h3>{product.name}</h3>
          {product.unit && <p className="meta">{product.unit}</p>}
        </div>
      </Link>

      <div className="card-foot">
          <Price product={product} /> 
        {!product.in_stock ? (
          <span className="badge badge-cancelled">Out of stock</span>
        ) : quantity > 0 ? (
          <QuantityStepper value={quantity} max={max} label={product.name} onChange={(q) => cart.setQty(product.id, q)} />
        ) : (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              cart.add(product)
              toast.success(`${product.name} added to your cart.`)
            }}
          >
            Add
          </button>
        )}
      </div>
      {product.in_stock && product.stock <= 5 && <p className="low-stock">Only {product.stock} left</p>}
    </article>
  )
}
