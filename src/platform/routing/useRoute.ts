import { useCallback, useEffect, useState } from 'react'

export type Route =
  | { name: 'profiles' }
  | { name: 'editProfile'; id?: string }
  | { name: 'hub' }
  | { name: 'game'; gameId: string; options: unknown }

interface HistoryEntry {
  route: Route
  /** Depth in the in-app stack, so exit can tell "go back" from "no previous screen". */
  depth: number
}

const START: Route = { name: 'profiles' }

function isEntry(value: unknown): value is HistoryEntry {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as HistoryEntry).depth === 'number' &&
    typeof (value as HistoryEntry).route?.name === 'string'
  )
}

function currentEntry(): HistoryEntry {
  return isEntry(window.history.state) ? window.history.state : { route: START, depth: 0 }
}

/** Minimal history-backed router: pushState per screen so the iOS back-swipe walks back. */
export function useRoute() {
  const [entry, setEntry] = useState<HistoryEntry>(() => {
    const e = currentEntry()
    window.history.replaceState(e, '')
    return e
  })

  useEffect(() => {
    const onPop = () => setEntry(currentEntry())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = useCallback((route: Route) => {
    const next: HistoryEntry = { route, depth: currentEntry().depth + 1 }
    window.history.pushState(next, '')
    setEntry(next)
  }, [])

  const replace = useCallback((route: Route) => {
    const next: HistoryEntry = { route, depth: currentEntry().depth }
    window.history.replaceState(next, '')
    setEntry(next)
  }, [])

  /** Go back one screen, or replace with `fallback` when there is nothing behind us. */
  const back = useCallback(
    (fallback: Route) => {
      if (currentEntry().depth > 0) window.history.back()
      else replace(fallback)
    },
    [replace],
  )

  return { route: entry.route, navigate, replace, back }
}
