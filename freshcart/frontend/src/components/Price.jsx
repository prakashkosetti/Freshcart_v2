import { formatMoney } from '../lib/format'

/** Selling price, plus the crossed-out original price and "% off" when discounted. */
export default function Price({ product, large = false }) {
  const off = product.discount_percent || 0
  return (
    <div className={`price-block ${large ? 'large' : ''}`}>
      <p className="price">{formatMoney(product.price)}</p>
      {off > 0 && (
        <p className="was">
          <s>{formatMoney(product.mrp)}</s>
          <span className="off">{off}% off</span>
        </p>
      )}
    </div>
  )
}