import { describe, expect, it } from 'vitest'
import { formatMoney } from './format'

describe('formatMoney', () => {
  it('drops .00 on whole amounts and keeps two decimals otherwise', () => {
    expect(formatMoney('150.00')).toBe('₹150')
    expect(formatMoney(150.5)).toBe('₹150.50')
    expect(formatMoney(1234567)).toBe('₹12,34,567') // Indian digit grouping
  })
  it('does not crash on bad input', () => {
    expect(formatMoney(undefined)).toBe('—')
  })
})
