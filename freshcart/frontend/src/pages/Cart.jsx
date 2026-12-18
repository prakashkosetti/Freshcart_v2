import { Link } from 'react-router-dom'
import OrderSummary from '../components/OrderSummary'
import { ProductImage } from '../components/ProductCard'
import QuantityStepper from '../components/QuantityStepper'
import { EmptyState } from '../components/States'
import { useCart } from '../context/CartContext'
import { useStore } from '../context/StoreContext'
import { formatMoney } from '../lib/format'
import { useCartSync } from '../lib/useCartSync'
import { useTitle } from '../lib/useTitle'

export default function Cart() {
  useTitle('Cart')
  const cart = useCart()
  const { config } = useStore()
  const { notes, dismissNotes } = useCartSync()

  if (cart.items.length === 0) {
    return (
      <>
        <h1>Your cart</h1>
        <EmptyState title="Your cart is empty" text="Add a few things you like and they’ll show up here." actionLabel="Start shopping" to="/products" />
      </>
    )
  }

  return (
    <>
      <h1>Your cart</h1>
      {notes.length > 0 && (
        <div className="notice" role="status">
          <ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul>
          <button type="button" className="link-btn" onClick={dismissNotes}>Dismiss</button>
        </div>
      )}
      <div className="two-col">
        <ul className="cart-list">
          {cart.items.map((item) => (
            <li key={item.id} className="cart-row">
              <ProductImage product={item} className="thumb" />
              <div className="cart-info">
                <Link to={`/products/${item.id}`}><strong>{item.name}</strong></Link>
                <p className="meta">{item.unit && `${item.unit} · `}{formatMoney(item.price)} each</p>
                <button type="button" className="link-btn danger" onClick={() => cart.remove(item.id)}>Remove</button>
              </div>
              <QuantityStepper value={item.quantity} max={Math.min(item.stock, config.max_qty_per_item)} label={item.name} onChange={(q) => cart.setQty(item.id, q)} />
              <p className="line-total">{formatMoney(Number(item.price) * item.quantity)}</p>
            </li>
          ))}
        </ul>
        <OrderSummary subtotal={cart.subtotal}>
          <Link to="/checkout" className="btn btn-block">Checkout</Link>
          <Link to="/products" className="btn btn-ghost btn-block">Keep shopping</Link>
        </OrderSummary>
      </div>
    </>
  )
}
