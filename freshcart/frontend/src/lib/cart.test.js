import { describe, expect, it } from 'vitest'
import {
  addItem, applyStockProblems, cartCount, cartSubtotal, deliveryFee,
  removeItem, setQuantity, syncWithProducts,
} from './cart'

const apple = { id: 1, name: 'Apple', price: '150.00', stock: 5, unit: '1 kg', image_url: null }
const milk = { id: 2, name: 'Milk', price: '30.50', stock: 100 }

describe('cart', () => {
  it('adds, merges and caps at stock', () => {
    let items = addItem([], apple)
    items = addItem(items, apple, 2)
    expect(items).toHaveLength(1)
    expect(items[0].quantity).toBe(3)
    items = addItem(items, apple, 10)
    expect(items[0].quantity).toBe(5) // stock is 5
  })

  it('caps at the per-item maximum', () => {
    expect(addItem([], milk, 50, 20)[0].quantity).toBe(20)
  })

  it('ignores out-of-stock products', () => {
    expect(addItem([], { ...apple, stock: 0 })).toEqual([])
  })

  it('setQuantity clamps and removes at zero', () => {
    const items = addItem([], apple)
    expect(setQuantity(items, 1, 99)[0].quantity).toBe(5)
    expect(setQuantity(items, 1, 0)).toEqual([])
    expect(removeItem(items, 1)).toEqual([])
  })

  it('computes totals without floating point drift', () => {
    const items = [
      { ...addItem([], milk, 3)[0] }, // 3 x 30.50
      { ...addItem([], { id: 3, name: 'Dal', price: '0.10', stock: 9 }, 3)[0] }, // 3 x 0.10
    ]
    expect(cartSubtotal(items)).toBe(91.8)
    expect(cartCount(items)).toBe(6)
  })

  it('delivery fee is free at the threshold and zero for an empty cart', () => {
    const config = { delivery_fee: '40.00', free_delivery_threshold: '499.00' }
    expect(deliveryFee(498.99, config)).toBe(40)
    expect(deliveryFee(499, config)).toBe(0)
    expect(deliveryFee(0, config)).toBe(0)
  })

  it('syncs prices, stock and removes unavailable products', () => {
    const items = [...addItem([], apple, 4), ...addItem([], milk, 2), ...addItem([], { id: 9, name: 'Gone', price: '1', stock: 5 })]
    const fresh = [{ ...apple, price: '160.00', stock: 2 }, { ...milk, stock: 0 }]
    const { items: next, notes } = syncWithProducts(items, fresh)
    expect(next.map((i) => i.id)).toEqual([1])
    expect(next[0]).toMatchObject({ quantity: 2, price: '160.00' })
    expect(notes).toHaveLength(4)
  })

  it('applies stock problems reported by the server', () => {
    const items = [...addItem([], apple, 4), ...addItem([], milk, 2)]
    const next = applyStockProblems(items, [
      { product: 1, available: 2 },
      { product: 2, available: 0 },
    ])
    expect(next).toHaveLength(1)
    expect(next[0]).toMatchObject({ id: 1, quantity: 2, stock: 2 })
  })
})
