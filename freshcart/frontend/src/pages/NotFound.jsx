import { EmptyState } from '../components/States'
import { useTitle } from '../lib/useTitle'

export default function NotFound() {
  useTitle('Page not found')
  return <EmptyState title="We can’t find that page" text="The link may be old or mistyped." actionLabel="Go to the home page" to="/" />
}
