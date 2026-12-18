import { deliveryFee } from '../lib/cart'
import { formatMoney } from '../lib/format'
import { useStore } from '../context/StoreContext'

export default function OrderSummary({ subtotal, children }) {
  const { config } = useStore()
  const fee = deliveryFee(subtotal, config)
  const threshold = Number(config.free_delivery_threshold)
  const remaining = threshold - subtotal

  return (
    <aside className="summary" aria-label="Order summary">
      <h2>Summary</h2>
      <dl>
        <div><dt>Subtotal</dt><dd>{formatMoney(subtotal)}</dd></div>
        <div><dt>Delivery</dt><dd>{fee === 0 ? 'Free' : formatMoney(fee)}</dd></div>
        <div className="total"><dt>Total</dt><dd>{formatMoney(subtotal + fee)}</dd></div>
      </dl>
      {remaining > 0 && subtotal > 0 && (
        <p className="hint">Add {formatMoney(remaining)} more for free delivery.</p>
      )}
      {children}
    </aside>
  )
}
