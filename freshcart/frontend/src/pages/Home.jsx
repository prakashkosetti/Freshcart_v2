import { Link, useNavigate } from 'react-router-dom'
import { ErrorState } from '../components/States'
import ProductGrid, { SkeletonGrid } from '../components/ProductGrid'
import { SearchIcon, TruckIcon, UndoIcon, WalletIcon } from '../components/Icons'
import { useStore } from '../context/StoreContext'
import { formatMoney } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useTitle } from '../lib/useTitle'
import { getProducts } from '../services/api'

async function loadFeatured() {
  const featured = await getProducts({ is_featured: true })
  if (featured.results.length) return featured.results
  return (await getProducts({})).results.slice(0, 8)
}

export default function Home() {
  useTitle('')
  const navigate = useNavigate()
  const { config, categories } = useStore()
  const { data, error, loading, reload } = useAsync(loadFeatured, 'featured')
  const photos = (data || []).filter((p) => p.image_url).slice(0, 3)

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>Fresh groceries from the market to your door</h1>
          <p>
            Fruit, vegetables, dairy and everyday basics.
            {' '}Delivery is free on orders over {formatMoney(config.free_delivery_threshold)}.
          </p>
          <form
            className="hero-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              const q = new FormData(e.currentTarget).get('q').trim()
              navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products')
            }}
          >
            <label htmlFor="hero-q" className="sr-only">Search products</label>
            <input id="hero-q" name="q" type="search" placeholder="Search for milk, apples, tomatoes…" />
            <button type="submit" className="btn btn-light"><SearchIcon width={18} height={18} /> Search</button>
          </form>
        </div>
        {photos.length > 0 && (
          <div className="hero-photos" aria-hidden="true">
            {photos.map((p, i) => (
              <img key={p.id} src={p.image_url} alt="" className={`photo photo-${i + 1}`} />
            ))}
          </div>
        )}
      </section>

      {categories.length > 0 && (
        <section aria-labelledby="cat-h">
          <h2 id="cat-h">Shop by category</h2>
          <div className="chips">
            {categories.map((c) => (
              <Link key={c.id} to={`/products?category=${c.id}`} className="chip">{c.name}</Link>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="feat-h">
        <div className="section-head">
          <h2 id="feat-h">Fresh picks</h2>
          <Link to="/products">See everything</Link>
        </div>
        {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <SkeletonGrid count={4} /> : <ProductGrid products={data} />}
      </section>

      <section className="perks" aria-label="How ordering works">
        <div><TruckIcon /><h3>Free delivery over {formatMoney(config.free_delivery_threshold)}</h3><p>Under that, delivery is a flat {formatMoney(config.delivery_fee)}.</p></div>
        <div><WalletIcon /><h3>Pay your way</h3><p>Cash on delivery{config.online_payments_enabled ? ', or pay online with UPI, card or netbanking' : ''}.</p></div>
        <div><UndoIcon /><h3>Change your mind?</h3><p>Cancel from your orders page any time before it goes out for delivery.</p></div>
      </section>
    </>
  )
}
