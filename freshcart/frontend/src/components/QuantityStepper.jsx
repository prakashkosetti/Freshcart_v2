import { MinusIcon, PlusIcon } from './Icons'

export default function QuantityStepper({ value, onChange, max, label }) {
  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" onClick={() => onChange(value - 1)} aria-label={`Decrease ${label}`}>
        <MinusIcon width={16} height={16} />
      </button>
      <output aria-live="polite">{value}</output>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={`Increase ${label}`}
      >
        <PlusIcon width={16} height={16} />
      </button>
    </div>
  )
}
