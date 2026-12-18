import { startPayment, verifyPayment } from '../services/api'
import { payWithRazorpay } from './razorpay'

/**
 * Take online payment for an existing order.
 * Resolves { status: 'paid', order } or { status: 'dismissed' }.
 * Throws an Error with a `userMessage` (or an axios error) for the UI to show.
 */
export async function payForOrder(order, user) {
  const params = await startPayment(order.id)
  const result = await payWithRazorpay({ params, order, user })
  if (result.status !== 'paid') return { status: 'dismissed' }

  try {
    const updated = await verifyPayment({ order: order.id, ...result.response })
    return { status: 'paid', order: updated }
  } catch (cause) {
    const error = new Error('payment verification failed', { cause })
    error.userMessage =
      `We received your payment but couldn't confirm it yet. Order #${order.id} will update ` +
      'automatically in a few minutes. If it doesn’t, contact us with that order number.'
    throw error
  }
}
