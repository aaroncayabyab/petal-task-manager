"use client"

import { useCallback, useSyncExternalStore } from "react"

/**
 * A yes/no preference kept in this window's storage (e.g. "show the week chart"). Reads the
 * default during prerender, then the saved value, without a state-in-effect round trip.
 */
export function useStoredFlag(
  key: string,
  fallback: boolean
): [boolean, (next: boolean) => void] {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const onStorage = (e: StorageEvent) => e.key === key && onChange()
      const onLocal = (e: Event) =>
        (e as CustomEvent).detail === key && onChange()
      window.addEventListener("storage", onStorage)
      window.addEventListener("petal-flag", onLocal)
      return () => {
        window.removeEventListener("storage", onStorage)
        window.removeEventListener("petal-flag", onLocal)
      }
    },
    [key]
  )
  const read = () => {
    try {
      const v = localStorage.getItem(key)
      return v === null ? fallback : v === "1"
    } catch {
      return fallback
    }
  }
  const value = useSyncExternalStore(subscribe, read, () => fallback)
  const set = useCallback(
    (next: boolean) => {
      try {
        localStorage.setItem(key, next ? "1" : "0")
      } catch {}
      window.dispatchEvent(new CustomEvent("petal-flag", { detail: key }))
    },
    [key]
  )
  return [value, set]
}
