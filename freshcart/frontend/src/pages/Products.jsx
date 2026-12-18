import { useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorState } from '../components/States'
import Pagination from '../components/Pagination'
import ProductGrid, { SkeletonGrid } from '../components/ProductGrid'
import { SearchIcon } from '../components/Icons'
import { useStore } from '../context/StoreContext'
import { useAsync } from '../lib/useAsync'
import { useTitle } from '../lib/useTitle'
import { getProducts } from '../services/api'

const SORTS = [
  ['name', 'Name A–Z'],
  ['price', 'Price: low to high'],
  ['-price', 'Price: high to low'],
  ['-created_at', 'Newest'],
]

export default function Products() {
  useTitle('Shop')
  const { categories, brands } = useStore()
  const [params, setParams] = useSearchParams()
  const search = params.get('search') || ''
  const category = params.get('category') || ''
  const brand = params.get('brand') || ''
  const ordering = params.get('ordering') || 'name'
  const inStock = params.get('in_stock') === 'true'
  const page = Number(params.get('page')) || 1

  const { data, error, loading, reload } = useAsync(
    () =>
      getProducts({
        search: search || undefined,
        category: category || undefined,
        brand: brand || undefined,
        ordering,
        in_stock: inStock || undefined,
        page,
      }),
    params.toString(),
  )

  const update = (changes) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  const filtered = Boolean(search || category || brand || inStock)
  const results = data?.results || []

  return (
    <>
      <h1>Shop</h1>

      <form
        className="toolbar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          update({ search: new FormData(e.currentTarget).get('q').trim() })
        }}
      >
        <div className="searchbox">
          <SearchIcon />
          <label htmlFor="q" className="sr-only">Search products</label>
          {/* key resets the box when filters are cleared elsewhere */}
          <input key={search} id="q" name="q" type="search" defaultValue={search} placeholder="Search products" />
        </div>
        <button type="submit" className="btn">Search</button>
      </form>

      <div className="filters">
        <div className="chips" role="group" aria-label="Category">
          <button type="button" className={`chip ${!category ? 'is-active' : ''}`} aria-pressed={!category} onClick={() => update({ category: '' })}>All</button>
          {categories.map((c) => (
            <button key={c.id} type="button" className={`chip ${String(c.id) === category ? 'is-active' : ''}`}
              aria-pressed={String(c.id) === category} onClick={() => update({ category: String(c.id) })}>
              {c.name}
            </button>
          ))}
        </div>
        <div className="filter-controls">
            {brands.length > 0 && (
            <label className="select">
              <span className="sr-only">Brand</span>
              <select value={brand} onChange={(e) => update({ brand: e.target.value })}>
                <option value="">All brands</option>
                {brands.map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
              </select>
            </label>
          )}
          <label className="check">
            <input type="checkbox" checked={inStock} onChange={(e) => update({ in_stock: e.target.checked ? 'true' : '' })} />
            In stock only
          </label>
          <label className="select">
            <span className="sr-only">Sort by</span>
            <select value={ordering} onChange={(e) => update({ ordering: e.target.value === 'name' ? '' : e.target.value })}>
              {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {error && error.response?.status === 404 && page > 1 ? (
        <EmptyState title="That page doesn’t exist" text="The list got shorter since you last looked." />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <SkeletonGrid />
      ) : results.length === 0 ? (
        <div className="state">
          <h2>{filtered ? 'Nothing matches those filters' : 'No products yet'}</h2>
          <p>{filtered ? 'Try a different search or clear the filters.' : 'Check back soon.'}</p>
          {filtered && (
            <button type="button" className="btn" onClick={() => setParams(new URLSearchParams())}>Clear filters</button>
          )}
        </div>
      ) : (
        <div className={loading ? 'is-refreshing' : ''}>
          <p className="result-count" aria-live="polite">{data.count} {data.count === 1 ? 'product' : 'products'}</p>
          <ProductGrid products={results} />
          <Pagination page={page} hasPrev={Boolean(data.previous)} hasNext={Boolean(data.next)} onChange={(p) => update({ page: p > 1 ? String(p) : '' })} />
        </div>
      )}
    </>
  )
}
