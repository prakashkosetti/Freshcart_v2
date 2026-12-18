import { Link } from 'react-router-dom'
import { EmptyState, ErrorState } from '../components/States'
import { useStore } from '../context/StoreContext'
import { useTitle } from '../lib/useTitle'

export default function Categories() {
  useTitle('Categories')
  const { categories, categoriesLoading, categoriesError, reloadCategories } = useStore()

  return (
    <>
      <h1>Categories</h1>
      {categoriesError ? (
        <ErrorState error={categoriesError} onRetry={reloadCategories} />
      ) : categoriesLoading && categories.length === 0 ? (
        <p role="status">Loading…</p>
      ) : categories.length === 0 ? (
        <EmptyState title="No categories yet" text="Check back soon." />
      ) : (
        <div className="category-grid">
          {categories.map((c) => (
            <Link key={c.id} to={`/products?category=${c.id}`} className="category-card">
              <h2>{c.name}</h2>
              <p>{c.description}</p>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
