"use client"

import { useSyncExternalStore } from "react"
import useSWR, { mutate } from "swr"

import type { Archive, Board, FocusToday, Settings, Today, Todo } from "./api"
import { localISODate, timeOfDay, type TimeOfDay } from "./time"

export const useSettings = () => useSWR<Settings>("/api/settings")
export const useTodos = () => useSWR<Todo[]>("/api/todos")
export const useBoard = () => useSWR<Board>("/api/board")
export const useArchive = () => useSWR<Archive>("/api/archive")

export function useFocusToday() {
  const date = useLocalDate()
  return useSWR<FocusToday>(date ? `/api/focus/today?on=${date}` : null)
}

export function useToday() {
  const date = useLocalDate()
  return useSWR<Today>(date ? `/api/today?on=${date}` : null)
}

/** Everything is linked (home mirrors the todo list and board), so refresh every API key. */
export const refreshAll = () =>
  mutate((key) => typeof key === "string" && key.startsWith("/api/"))

/** Run a mutation, then refresh. Errors surface through the toast. */
export async function act<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn()
  } catch (e) {
    window.dispatchEvent(
      new CustomEvent("petal:error", {
        detail: e instanceof Error ? e.message : String(e),
      })
    )
  } finally {
    await refreshAll()
  }
}

// One shared minute clock. The server snapshot is null so prerendered HTML never
// disagrees with the browser; components render their time-based parts after hydration.
let now = new Date()
let timer: ReturnType<typeof setInterval> | undefined
const listeners = new Set<() => void>()
function subscribe(cb: () => void) {
  listeners.add(cb)
  if (listeners.size === 1) {
    now = new Date() // may be stale since module load
    timer = setInterval(() => {
      const next = new Date()
      if (
        next.getMinutes() !== now.getMinutes() ||
        next.getDate() !== now.getDate()
      ) {
        now = next
        listeners.forEach((l) => l())
      }
    }, 5_000)
  }
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0) clearInterval(timer)
  }
}

export function useNow(): Date | null {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => null
  )
}

export function useLocalDate(): string | null {
  const d = useNow()
  return d && localISODate(d)
}

const TODS = ["morning", "afternoon", "evening", "night"] as const

/** Clock-driven scene state (null before hydration). `?tod=night` overrides it for previews. */
export function useTimeOfDay(): TimeOfDay | null {
  const d = useNow()
  const override = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("tod"),
    () => null
  )
  if (!d) return null
  return (TODS as readonly string[]).includes(override ?? "")
    ? (override as TimeOfDay)
    : timeOfDay(d)
}
