import { Link, useSearchParams } from 'react-router-dom'
import Pagination from '../components/Pagination'
import { StatusBadge } from '../components/OrderStatus'
import { EmptyState, ErrorState, PageSpinner } from '../components/States'
import { formatDate, formatMoney } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useTitle } from '../lib/useTitle'
import { getOrders } from '../services/api'

export default function Orders() {
  useTitle('My orders')
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const { data, error, loading, reload } = useAsync(() => getOrders(page), page)

  return (
    <>
      <h1>My orders</h1>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <PageSpinner />
      ) : data.results.length === 0 ? (
        <EmptyState title="No orders yet" text="When you place an order it will show up here." actionLabel="Start shopping" to="/products" />
      ) : (
        <>
          <ul className="order-list">
            {data.results.map((order) => (
              <li key={order.id}>
                <Link to={`/orders/${order.id}`} className="order-card">
                  <div>
                    <strong>Order #{order.id}</strong>
                    <p className="meta">{formatDate(order.created_at)}</p>
                    <p className="items-line">
                      {order.items.slice(0, 3).map((i) => `${i.quantity} × ${i.product_name}`).join(', ')}
                      {order.items.length > 3 && ` and ${order.items.length - 3} more`}
                    </p>
                  </div>
                  <div className="order-side">
                    <StatusBadge status={order.status}>{order.status_display}</StatusBadge>
                    <strong>{formatMoney(order.total)}</strong>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={page} hasPrev={Boolean(data.previous)} hasNext={Boolean(data.next)}
            onChange={(p) => setParams(p > 1 ? { page: String(p) } : {})} />
        </>
      )}
    </>
  )
}
