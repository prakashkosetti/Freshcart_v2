const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js'

function loadScript() {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.onload = resolve
    script.onerror = () => {
      const error = new Error('payment script failed to load')
      error.userMessage = "Couldn't load the payment window. Check your connection and try again."
      reject(error)
    }
    document.body.appendChild(script)
  })
}

/**
 * Open Razorpay Checkout. Resolves with
 *   { status: 'paid', response }  – customer paid (verify it on the server!)
 *   { status: 'dismissed' }       – customer closed the window
 */
export async function payWithRazorpay({ params, order, user }) {
  await loadScript()
  return new Promise((resolve) => {
    const checkout = new window.Razorpay({
      key: params.key,
      amount: params.amount,
      currency: params.currency,
      name: params.name,
      description: params.description,
      order_id: params.razorpay_order_id,
      prefill: { name: order.full_name, email: user.email, contact: order.phone },
      theme: { color: '#2c7a4b' },
      handler: (response) => resolve({ status: 'paid', response }),
      modal: { ondismiss: () => resolve({ status: 'dismissed' }) },
    })
    checkout.open()
  })
}
