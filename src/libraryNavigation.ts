import { useRef, useState } from 'react'

// Filters belong to one browser history entry, including its restored copy after a reload.
export function useLibraryFilters<
  T extends Record<string, string | number | boolean | null>,
>(key: 'articleFilters' | 'supplierFilters', defaults: T) {
  const [filters, setFilters] = useState<T>(() => {
    const stored = history.state?.[key]
    const initial = { ...defaults }
    if (stored && typeof stored === 'object') {
      for (const field of Object.keys(defaults) as (keyof T)[]) {
        const value = stored[field]
        const base = defaults[field]
        const valid =
          base === null
            ? value === null || typeof value === 'string'
            : typeof value === typeof base
        if (valid) {
          initial[field] = value
        }
      }
    }
    return initial
  })
  const current = useRef(filters)
  function update(patch: Partial<T>) {
    const next = { ...current.current, ...patch }
    current.current = next
    setFilters(next)
    history.replaceState({ ...history.state, [key]: next }, '')
  }
  return [filters, update] as const
}
