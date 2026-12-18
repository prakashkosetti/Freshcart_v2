import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { StatusBadge, Tracker } from '../components/OrderStatus'
import { EmptyState, ErrorState, PageSpinner } from '../components/States'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { errorMessage } from '../lib/errors'
import { formatDate, formatDay, formatMoney, formatSlot } from '../lib/format'
import { payForOrder } from '../lib/payNow'
import { useAsync } from '../lib/useAsync'
import { useTitle } from '../lib/useTitle'
import { cancelOrder, getOrder, getProductsByIds } from '../services/api'

export default function OrderDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const toast = useToast()
  const cart = userCart()
  const navigate = useNavigate()
  const { data: order, error, loading, reload } = useAsync(() => getOrder(id), id)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  useTitle(`Order #${id}`)

  if (error?.response?.status === 404) {
    return <EmptyState title="We couldn’t find that order" actionLabel="Back to my orders" to="/orders" />
  }
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (loading && !order) return <PageSpinner />

  async function cancel() {
    setBusy(true)
    try {
      await cancelOrder(order.id)
      toast.success(`Order #${order.id} cancelled.`)
    } catch (err) {
      toast.error(errorMessage(err))
    }
    setConfirming(false)
    setBusy(false)
    reload()
  }

  async function payNow() {
    setBusy(true)
    try {
      const result = await payForOrder(order, user)
      if (result.status === 'paid') toast.success('Payment received. Thank you!')
    } catch (err) {
      toast.error(errorMessage(err))
    }
    setBusy(false)
    reload()
  }
   
    async function reorder() {
    setBusy(true)
    try {
      const products = await getProductsByIds(order.items.map((i) => i.product).filter(Boolean))
      const byId = new Map(products.map((p) => [p.id, p]))
      const skipped = []
      for (const item of order.items) {
        const product = byId.get(item.product)
        if (!product || !product.in_stock) {
          skipped.push(item.product_name)
          continue
        }
        cart.add(product, Math.min(item.quantity, product.stock))
      }
      if (skipped.length === order.items.length) {
        toast.error('None of these items are available right now.')
        setBusy(false)
        return
      }
      if (skipped.length) toast.info(`Not available right now: ${skipped.join(', ')}.`)
      else toast.success('Items added to your cart.')
      navigate('/cart')
    } catch (err) {
      toast.error(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <>
      <p className="crumb"><Link to="/orders">← My orders</Link></p>
      {params.get('placed') && order.status !== 'cancelled' && (
        <div className="notice notice-success" role="status">
          <strong>Thanks, your order is in.</strong> {order.payment_method === 'cod' ? 'Please keep the amount ready for delivery.' : 'We’ll start getting it ready.'}
        </div>
      )}

      <div className="order-head">
        <h1>Order #{order.id}</h1>
        <StatusBadge status={order.status}>{order.status_display}</StatusBadge>
      </div>
      <p className="meta">Placed {formatDate(order.created_at)}</p>
      {order.delivery_date && (
      <p className="meta">Delivery: {formatDay(order.delivery_date)}, {formatSlot(order.delivery_slot)}</p>)}
      <Tracker status={order.status} />

      <div className="two-col">
        <section aria-label="Items">
          <ul className="mini-items big">
            {order.items.map((item) => (
              <li key={item.id}>
                <span>{item.quantity} × {item.product_name}{item.unit && <small> ({item.unit})</small>}</span>
                <span>{formatMoney(item.line_total)}</span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="summary">
          <dl>
            <div><dt>Subtotal</dt><dd>{formatMoney(order.subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>{Number(order.delivery_fee) === 0 ? 'Free' : formatMoney(order.delivery_fee)}</dd></div>
            <div className="total"><dt>Total</dt><dd>{formatMoney(order.total)}</dd></div>
          </dl>
          <p className="meta">{order.payment_method_display} · {order.payment_status_display}</p>
          {order.payment_status === 'refund_due' && <p className="hint">Your refund is being processed.</p>}

          <h3>Delivering to</h3>
          <address>
            {order.full_name}<br />{order.address_line}<br />{order.city}, {order.state} {order.pincode}<br />{order.phone}
          </address>
          {order.notes && <p className="meta">Note: {order.notes}</p>}

          {order.can_pay && (
            <button type="button" className="btn btn-block" onClick={payNow} disabled={busy}>
              {busy ? 'Opening payment…' : `Pay ${formatMoney(order.total)} now`}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-block" onClick={reorder} disabled={busy}>
            Order again
          </button>
          {order.can_cancel && !confirming && (
            <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirming(true)}>Cancel order</button>
          )}
          {order.can_cancel && confirming && (
            <div className="confirm" role="alert">
              <p>Cancel this order? Your items go back on the shelf.</p>
              <button type="button" className="btn btn-danger" onClick={cancel} disabled={busy}>Yes, cancel order</button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)} disabled={busy}>Keep order</button>
            </div>
          )}
        </aside>
      </div>
    </>
  )
}
