const rupee = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})
const rupeeExact = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 150 -> ₹150, 150.5 -> ₹150.50 (no ugly ".00" on whole amounts). */
export function formatMoney(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return Number.isInteger(n) ? rupee.format(n) : rupeeExact.format(n)
}

export function formatDate(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}


/** "2026-12-18" -> Today / Tomorrow / "Fri, 18 Dec" (in the shopper's own calendar). */
export function formatDay(iso) {
  const [year, month, day] = String(iso).split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (Number.isNaN(date.getTime())) return ''
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((date - today) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "10:00-12:00" -> "10:00 – 12:00" */
export const formatSlot = (slot) => String(slot || '').replace('-', ' – ')