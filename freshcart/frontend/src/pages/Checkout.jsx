import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Field from '../components/Field'
import OrderSummary from '../components/OrderSummary'
import { EmptyState } from '../components/States'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import { errorMessage, fieldErrors } from '../lib/errors'
import { formatMoney, formatDay, formatSlot } from '../lib/format'
import { payForOrder } from '../lib/payNow'
import { useCartSync } from '../lib/useCartSync'
import { useTitle } from '../lib/useTitle'
import { createOrder, getConfig } from '../services/api'
import { useAsync } from '../lib/useAsync'       

export default function Checkout() {
  useTitle('Checkout')
  const { user } = useAuth()
  const cart = useCart()
  const { config } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const { notes, dismissNotes } = useCartSync()

  const [form, setForm] = useState(() => ({
    full_name: user.name || '',
    phone: user.phone || '',
    address_line: user.address_line || '',
    city: user.city || '',
    state: user.state || '',
    pincode: user.pincode || '',
    notes: '',
  }))
  const [payment, setPayment] = useState('cod')
  const [saveAddress, setSaveAddress] = useState(!user.address_line)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
    // Re-read the delivery options now: slots that have become too soon disappear.
  const { data: freshConfig } = useAsync(getConfig, 'checkout-config')
  const options = (freshConfig || config).delivery_options || []
  const [choice, setChoice] = useState({ date: '', slot: '' })
  const dayOption = options.find((o) => o.date === choice.date) || options[0]
  const slot = dayOption?.slots.includes(choice.slot) ? choice.slot : dayOption?.slots[0] || ''
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  if (cart.items.length === 0 && !busy) {
    return <EmptyState title="Your cart is empty" text="Add something before checking out." actionLabel="Browse the shop" to="/products" />
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setFormError('')

    let order
    try {
      order = await createOrder({
        items: cart.items.map((i) => ({ product: i.id, quantity: i.quantity })),
        ...form,
        payment_method: payment,
        save_address: saveAddress,
        delivery_date: dayOption?.date,
        delivery_slot: slot,
      })
    } catch (err) {
      const data = err.response?.data
      if (err.response?.status === 409) {
        if (data?.items?.length) cart.applyProblems(data.items)
        setFormError(`${data?.detail || 'Your cart changed.'}${data?.items?.length ? ' We’ve updated your cart, so please review it and try again.' : ''}`)
      } else {
        setErrors(fieldErrors(err))
        setFormError(errorMessage(err, 'We couldn’t place your order. Please check the form and try again.'))
      }
      setBusy(false)
      return
    }

    // The order now exists and its stock is reserved, so the cart is done.
    cart.clear()

    if (payment === 'online') {
      try {
        const result = await payForOrder(order, user)
        if (result.status === 'paid') {
          toast.success('Payment received. Thank you!')
          navigate(`/orders/${order.id}?placed=1`, { replace: true })
          return
        }
        toast.info('Payment not completed. Your order is saved. You can pay from this page.')
      } catch (err) {
        toast.error(errorMessage(err))
      }
      navigate(`/orders/${order.id}`, { replace: true })
      return
    }

    toast.success(`Order #${order.id} placed.`)
    navigate(`/orders/${order.id}?placed=1`, { replace: true })
  }

  return (
    <>
      <h1>Checkout</h1>
      {notes.length > 0 && (
        <div className="notice" role="status">
          <ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul>
          <button type="button" className="link-btn" onClick={dismissNotes}>Dismiss</button>
        </div>
      )}
      <form className="two-col" onSubmit={submit} noValidate>
        <div className="stack">
          {formError && <p className="form-error" role="alert">{formError}</p>}
                  {options.length > 0 && (
            <fieldset>
              <legend>Delivery time</legend>
              <div className="chips" role="group" aria-label="Delivery day">
                {options.map((o) => (
                  <button key={o.date} type="button" aria-pressed={o.date === dayOption.date}
                    className={`chip ${o.date === dayOption.date ? 'is-active' : ''}`}
                    onClick={() => setChoice({ date: o.date, slot: '' })}>
                    {formatDay(o.date)}
                  </button>
                ))}
              </div>
              <div className="slot-grid" role="radiogroup" aria-label="Delivery window">
                {dayOption.slots.map((s) => (
                  <label key={s} className="radio slot">
                    <input type="radio" name="slot" value={s} checked={s === slot}
                      onChange={() => setChoice({ date: dayOption.date, slot: s })} />
                    <span>{formatSlot(s)}</span>
                  </label>
                ))}
              </div>
              {(errors.delivery_slot || errors.delivery_date) && (
                <p className="field-error">{errors.delivery_slot || errors.delivery_date}</p>
              )}
            </fieldset>
          )}
          <fieldset>
            <legend>Delivery address</legend>
            <div className="grid-2">
              <Field label="Full name" value={form.full_name} onChange={set('full_name')} error={errors.full_name} autoComplete="name" required />
              <Field label="Mobile number" type="tel" inputMode="numeric" value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" hint="10 digits, we’ll call if we can’t find you" required />
            </div>
            <Field label="Address" value={form.address_line} onChange={set('address_line')} error={errors.address_line} autoComplete="street-address" placeholder="House no., street, area" required />
            <div className="grid-3">
              <Field label="City" value={form.city} onChange={set('city')} error={errors.city} autoComplete="address-level2" required />
              <Field label="State" value={form.state} onChange={set('state')} error={errors.state} autoComplete="address-level1" required />
              <Field label="PIN code" inputMode="numeric" maxLength={6} value={form.pincode} onChange={set('pincode')} error={errors.pincode} autoComplete="postal-code" required />
            </div>
            <Field label="Delivery notes (optional)" as="textarea" rows={2} maxLength={300} value={form.notes} onChange={set('notes')} error={errors.notes} placeholder="Landmark, gate code, best time…" />
            <label className="check">
              <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
              Save this as my default address
            </label>
          </fieldset>

          <fieldset>
            <legend>Payment</legend>
            <label className="radio">
              <input type="radio" name="payment" value="cod" checked={payment === 'cod'} onChange={() => setPayment('cod')} />
              <span><strong>Cash on delivery</strong><small>Pay when your order arrives.</small></span>
            </label>
            {config.online_payments_enabled && (
              <label className="radio">
                <input type="radio" name="payment" value="online" checked={payment === 'online'} onChange={() => setPayment('online')} />
                <span><strong>Pay online</strong><small>UPI, cards or netbanking. We hold your items for {config.unpaid_order_expiry_minutes} minutes.</small></span>
              </label>
            )}
          </fieldset>
        </div>

        <OrderSummary subtotal={cart.subtotal}>
          <ul className="mini-items">
            {cart.items.map((i) => (
              <li key={i.id}><span>{i.quantity} × {i.name}</span><span>{formatMoney(Number(i.price) * i.quantity)}</span></li>
            ))}
          </ul>
          <button type="submit" className="btn btn-block" disabled={busy}>
            {busy ? 'Placing order…' : payment === 'online' ? 'Place order and pay' : 'Place order'}
          </button>
          <p className="hint">Final prices are confirmed when you place the order.</p>
        </OrderSummary>
      </form>
    </>
  )
}
