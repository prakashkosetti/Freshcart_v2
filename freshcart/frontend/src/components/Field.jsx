import { useId } from 'react'

export default function Field({ label, error, hint, as = 'input', children, ...props }) {
  const id = useId()
  const Control = as
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <Control id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined} {...props}>
        {children}
      </Control>
      {hint && !error && <p className="hint">{hint}</p>}
      {error && <p className="field-error" id={`${id}-err`}>{error}</p>}
    </div>
  )
}
