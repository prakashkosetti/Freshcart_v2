import { Link } from 'react-router-dom'
import { errorMessage } from '../lib/errors'

export function EmptyState({ title, text, actionLabel, to }) {
  return (
    <div className="state">
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {actionLabel && (
        <Link to={to} className="btn">{actionLabel}</Link>
      )}
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state state-error" role="alert">
      <h2>We couldn’t load this</h2>
      <p>{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>Try again</button>
      )}
    </div>
  )
}

export function PageSpinner() {
  return (
    <div className="state" role="status">
      <p>Loading…</p>
    </div>
  )
}
