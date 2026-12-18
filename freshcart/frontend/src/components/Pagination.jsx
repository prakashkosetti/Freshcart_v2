export default function Pagination({ page, hasNext, hasPrev, onChange }) {
  if (!hasNext && !hasPrev) return null
  return (
    <nav className="pagination" aria-label="Pagination">
      <button type="button" className="btn btn-ghost" disabled={!hasPrev} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span>Page {page}</span>
      <button type="button" className="btn btn-ghost" disabled={!hasNext} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </nav>
  )
}
