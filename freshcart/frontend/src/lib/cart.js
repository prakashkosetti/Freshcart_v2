// Pure cart logic (no React) so it can be unit-tested.
// A cart item is a snapshot of a product plus a quantity. The snapshot is only
// for display: the server re-prices everything when the order is placed.

export const DEFAULT_MAX_QTY = 20

const toCents = (price) => Math.round(Number(price) * 100)

export function toCartItem(product, quantity) {
  return {
    id: product.id,
    name: product.name,
    unit: product.unit || '',
    price: String(product.price),
    image_url: product.image_url || null,
    stock: Number(product.stock),
    quantity,
  }
}

function limitFor(stock, maxQty) {
  return Math.max(0, Math.min(Number(stock), maxQty))
}

export function addItem(items, product, quantity = 1, maxQty = DEFAULT_MAX_QTY) {
  const limit = limitFor(product.stock, maxQty)
  if (limit <= 0 || quantity <= 0) return items
  const existing = items.find((item) => item.id === product.id)
  if (existing) {
    return items.map((item) =>
      item.id === product.id
        ? { ...toCartItem(product, Math.min(item.quantity + quantity, limit)) }
        : item,
    )
  }
  return [...items, toCartItem(product, Math.min(quantity, limit))]
}

export function setQuantity(items, id, quantity, maxQty = DEFAULT_MAX_QTY) {
  if (quantity <= 0) return removeItem(items, id)
  return items.map((item) =>
    item.id === id
      ? { ...item, quantity: Math.min(quantity, limitFor(item.stock, maxQty)) }
      : item,
  )
}

export function removeItem(items, id) {
  return items.filter((item) => item.id !== id)
}

export function cartCount(items) {
  return items.reduce((total, item) => total + item.quantity, 0)
}

/** Subtotal as a number, computed in paise to avoid 0.1 + 0.2 style drift. */
export function cartSubtotal(items) {
  const cents = items.reduce((total, item) => total + toCents(item.price) * item.quantity, 0)
  return cents / 100
}

export function deliveryFee(subtotal, config) {
  if (subtotal <= 0) return 0
  return subtotal >= Number(config.free_delivery_threshold) ? 0 : Number(config.delivery_fee)
}

/**
 * Refresh cart snapshots with the latest products from the server.
 * Returns the new items plus human-readable notes about anything that changed.
 */
export function syncWithProducts(items, products, maxQty = DEFAULT_MAX_QTY) {
  const byId = new Map(products.map((p) => [p.id, p]))
  const notes = []
  const next = []

  for (const item of items) {
    const fresh = byId.get(item.id)
    if (!fresh || Number(fresh.stock) <= 0) {
      notes.push(`${item.name} is no longer available and was removed from your cart.`)
      continue
    }
    const limit = limitFor(fresh.stock, maxQty)
    let quantity = item.quantity
    if (quantity > limit) {
      quantity = limit
      notes.push(`Only ${limit} of ${fresh.name} left, so we updated the quantity.`)
    }
    if (toCents(fresh.price) !== toCents(item.price)) {
      notes.push(`The price of ${fresh.name} changed to ₹${Number(fresh.price)}.`)
    }
    next.push(toCartItem(fresh, quantity))
  }
  return { items: next, notes }
}

/** Apply the server's "these items are short" answer from a failed checkout. */
export function applyStockProblems(items, problems, maxQty = DEFAULT_MAX_QTY) {
  const byId = new Map(problems.map((p) => [p.product, p]))
  return items
    .map((item) => {
      const problem = byId.get(item.id)
      if (!problem) return item
      if (problem.available <= 0) return null
      return { ...item, stock: problem.available, quantity: Math.min(item.quantity, limitFor(problem.available, maxQty)) }
    })
    .filter(Boolean)
}
