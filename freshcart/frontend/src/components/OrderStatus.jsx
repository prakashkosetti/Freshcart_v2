const STEPS = [
  ['pending', 'Placed'],
  ['confirmed', 'Confirmed'],
  ['out_for_delivery', 'Out for delivery'],
  ['delivered', 'Delivered'],
]

export function StatusBadge({ status, children }) {
  return <span className={`badge badge-${status}`}>{children}</span>
}

/** A real sequence, so numbered steps are appropriate here. */
export function Tracker({ status }) {
  if (status === 'cancelled') return null
  const current = STEPS.findIndex(([key]) => key === status)
  return (
    <ol className="tracker" aria-label="Order progress">
      {STEPS.map(([key, label], index) => (
        <li key={key} className={index < current ? 'done' : index === current ? 'current' : ''}
            aria-current={index === current ? 'step' : undefined}>
          {label}
        </li>
      ))}
    </ol>
  )
}
