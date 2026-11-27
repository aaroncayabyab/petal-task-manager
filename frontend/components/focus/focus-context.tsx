"use client"

/**
 * The Focus timer: one for the whole app, so it keeps running while you visit other pages
 * (the mini timer shows it) and survives a relaunch (saved to localStorage).
 *
 * Time is measured from timestamps, never by counting ticks, so it stays right if the
 * machine sleeps or the window is in the background.
 *
 * Pomodoro: focus → break, with a long break every N focus sessions; durations come from
 * Settings. Count up: a stopwatch; stopping offers a break of about 1 min per 5 focused.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { api, type Settings } from "@/lib/api"
import { chime, playAmbient, stopAmbient, unlock } from "@/lib/focus/audio"
import { refreshAll, useSettings } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { askNotificationPermission, notify } from "@/lib/notify"
import { localISODate } from "@/lib/time"

export type FocusMode = "pomodoro" | "countup"
export type Phase = "focus" | "break" | "long"
export type Status = "idle" | "running" | "paused"
export type FocusLink = {
  kind: "todo" | "task"
  id: number
  title: string
} | null

interface TimerState {
  mode: FocusMode
  phase: Phase
  status: Status
  startedAt: number | null // epoch ms of the current run
  elapsedBefore: number // ms accumulated before the current run (pauses)
  target: number | null // ms for a countdown; null while counting up
  cycle: number // Pomodoro focus sessions finished in the current set
  earnedBreak: number | null // Count up: break (ms) on offer after stopping…
  earnedFocused: number | null // …and the focus (ms) that earned it
}

const INITIAL: TimerState = {
  mode: "pomodoro",
  phase: "focus",
  status: "idle",
  startedAt: null,
  elapsedBefore: 0,
  target: null,
  cycle: 0,
  earnedBreak: null,
  earnedFocused: null,
}

const STORAGE_KEY = "petal-focus"
const MIN = 60_000
/** Shorter stretches aren't worth recording as a session. */
const MIN_RECORD_MS = MIN

export function phaseMs(
  phase: Phase,
  s: Pick<Settings, "focus_minutes" | "break_minutes" | "long_break_minutes">
) {
  return (
    (phase === "focus"
      ? s.focus_minutes
      : phase === "break"
        ? s.break_minutes
        : s.long_break_minutes) * MIN
  )
}

/** About 1 minute of break per 5 focused, at least 1 and at most 30. */
export const earnedBreakFor = (focusedMs: number) =>
  Math.min(30, Math.max(1, Math.round(focusedMs / MIN / 5))) * MIN

interface FocusApi {
  state: TimerState
  /** ms on the clock: remaining for countdowns, elapsed while counting up. */
  display: number
  /** 0..1 progress through a countdown (count up: fraction of the current minute). */
  progress: number
  elapsed: number
  start: () => void
  pause: () => void
  stop: () => void
  skip: () => void
  reset: () => void
  setMode: (mode: FocusMode) => void
  setPhase: (phase: Phase) => void
  takeEarnedBreak: () => void
  dismissEarnedBreak: () => void
}

const FocusContext = createContext<FocusApi | null>(null)

export function useFocus() {
  const ctx = useContext(FocusContext)
  if (!ctx) throw new Error("useFocus outside FocusProvider")
  return ctx
}

function load(): TimerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...INITIAL, ...JSON.parse(raw) } : INITIAL
  } catch {
    return INITIAL
  }
}

export function FocusProvider({ children }: { children: ReactNode }) {
  const { data: settings } = useSettings()
  const t = useT()
  const [state, setState] = useState<TimerState>(INITIAL)
  const [now, setNow] = useState(() => Date.now())
  const loaded = useRef(false)
  const completedRun = useRef<number | null>(null)
  // Latest state for event handlers, so side effects (recording) never run inside a state
  // updater, which React may call twice.
  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  }, [state])

  // Restore after mount (localStorage isn't available during prerender), then save on change.
  useEffect(() => {
    const id = setTimeout(() => {
      setState(load())
      loaded.current = true
    })
    return () => clearTimeout(id)
  }, [])
  useEffect(() => {
    if (!loaded.current) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {}
  }, [state])

  const elapsed =
    state.elapsedBefore +
    (state.status === "running" && state.startedAt
      ? Math.max(0, now - state.startedAt)
      : 0)
  const idleTarget =
    state.mode === "pomodoro" && settings
      ? phaseMs(state.phase, settings)
      : state.phase === "focus"
        ? null
        : state.target
  const target = state.status === "idle" ? idleTarget : state.target
  const display = target == null ? elapsed : Math.max(0, target - elapsed)
  const progress =
    target == null ? (elapsed % MIN) / MIN : Math.min(1, elapsed / target)

  /** Save a focus stretch (Pomodoro or count-up) so it counts toward today. */
  const record = useCallback(
    (ms: number, completed: boolean, s: TimerState) => {
      if (ms < MIN_RECORD_MS) return
      void api
        .recordFocus({
          kind: s.mode,
          seconds: Math.round(ms / 1000),
          completed,
          local_date: localISODate(),
          intention: "",
          todo_id: null,
          task_id: null,
        })
        .then(() => refreshAll())
    },
    []
  )

  // Everything the clock needs, kept current for its interval callback.
  const ctx = useRef({ settings, t, record })
  useEffect(() => {
    ctx.current = { settings, t, record }
  })

  /** A countdown reached zero: record it, announce it, and move to the next phase. */
  const complete = useCallback((s: TimerState) => {
    const { settings, t, record } = ctx.current
    if (!settings || s.target == null) return
    const announce = (title: string, body: string) => {
      if (settings.focus_chime) chime()
      if (settings.focus_notify) notify(title, body)
    }
    const auto = settings.focus_auto_start
    if (s.phase === "focus") {
      record(s.target, true, s)
      const cycle = s.cycle + 1
      const next: Phase =
        cycle % settings.long_break_every === 0 ? "long" : "break"
      announce(t.focus.notify.focusDone, t.focus.notify.focusDoneBody)
      setState({
        ...s,
        phase: next,
        cycle,
        ...run(auto, phaseMs(next, settings)),
      })
    } else {
      announce(t.focus.notify.breakDone, t.focus.notify.breakDoneBody)
      const toFocus =
        s.mode === "pomodoro"
          ? run(auto, phaseMs("focus", settings))
          : run(false, null)
      setState({
        ...s,
        phase: "focus",
        ...toFocus,
        cycle: s.phase === "long" ? 0 : s.cycle,
      })
    }
  }, [])

  // The clock: ticks only while running, and is what notices a countdown reaching zero.
  useEffect(() => {
    if (state.status !== "running") return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      const s = latest.current
      if (s.status !== "running" || s.target == null || !s.startedAt) return
      if (
        s.elapsedBefore + (t - s.startedAt) < s.target ||
        completedRun.current === s.startedAt
      )
        return
      completedRun.current = s.startedAt // never complete the same run twice
      complete(s)
    }
    const first = setTimeout(tick)
    const id = setInterval(tick, 250)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [state.status, state.startedAt, complete])

  // Ambient sound plays while focusing.
  const focusing = state.status === "running" && state.phase === "focus"
  const sound = settings?.focus_sound ?? "none"
  const volume = settings?.focus_volume ?? 0.5
  useEffect(() => {
    if (focusing) playAmbient(sound, volume)
    else stopAmbient()
  }, [focusing, sound, volume])
  useEffect(() => () => stopAmbient(), [])

  const ask = () => {
    unlock()
    askNotificationPermission()
  }

  const apiValue = useMemo<FocusApi>(
    () => ({
      state,
      display,
      progress,
      elapsed,
      start: () => {
        ask()
        setState((s) => {
          if (s.status === "running") return s
          if (s.status === "paused")
            return { ...s, status: "running", startedAt: Date.now() }
          const tgt =
            s.mode === "pomodoro" && settings
              ? phaseMs(s.phase, settings)
              : s.phase === "focus"
                ? null
                : s.target
          return {
            ...s,
            status: "running",
            startedAt: Date.now(),
            elapsedBefore: 0,
            target: tgt,
            earnedBreak: null,
            earnedFocused: null,
          }
        })
      },
      pause: () =>
        setState((s) =>
          s.status === "running"
            ? {
                ...s,
                status: "paused",
                elapsedBefore:
                  s.elapsedBefore + (Date.now() - (s.startedAt ?? Date.now())),
                startedAt: null,
              }
            : s
        ),
      stop: () => {
        const s = latest.current
        if (s.status === "idle") return
        const ms =
          s.elapsedBefore +
          (s.status === "running" && s.startedAt ? Date.now() - s.startedAt : 0)
        const focus = s.phase === "focus"
        if (focus) record(ms, false, s)
        const earned =
          s.mode === "countup" && focus && ms >= MIN ? earnedBreakFor(ms) : null
        setState({
          ...s,
          phase: "focus",
          ...run(false, null),
          earnedBreak: earned,
          earnedFocused: earned ? ms : null,
        })
      },
      skip: () =>
        setState((s) => ({
          ...s,
          phase: "focus",
          ...run(false, null),
          cycle: s.phase === "long" ? 0 : s.cycle,
        })),
      reset: () => setState((s) => ({ ...INITIAL, mode: s.mode })),
      setMode: (mode) =>
        setState((s) =>
          s.status === "idle"
            ? {
                ...s,
                mode,
                phase: "focus",
                earnedBreak: null,
                earnedFocused: null,
              }
            : s
        ),
      setPhase: (phase) =>
        setState((s) => (s.status === "idle" ? { ...s, phase } : s)),
      takeEarnedBreak: () => {
        ask()
        setState((s) =>
          s.earnedBreak
            ? {
                ...s,
                phase: "break",
                ...run(true, s.earnedBreak),
                earnedBreak: null,
                earnedFocused: null,
              }
            : s
        )
      },
      dismissEarnedBreak: () =>
        setState((s) => ({ ...s, earnedBreak: null, earnedFocused: null })),
    }),
    [state, display, progress, elapsed, settings, record]
  )

  return (
    <FocusContext.Provider value={apiValue}>{children}</FocusContext.Provider>
  )
}

/** Fields for a fresh run: started now if `go`, otherwise waiting at idle. */
function run(
  go: boolean,
  target: number | null
): Pick<TimerState, "status" | "startedAt" | "elapsedBefore" | "target"> {
  return {
    status: go ? "running" : "idle",
    startedAt: go ? Date.now() : null,
    elapsedBefore: 0,
    target,
  }
}
