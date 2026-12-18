import { useEffect } from 'react'

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} – FreshCart` : 'FreshCart – fresh groceries delivered'
  }, [title])
}
