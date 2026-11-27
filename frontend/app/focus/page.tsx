"use client"

import {
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Square,
  Timer,
} from "lucide-react"

import { FocusDial } from "@/components/focus/focus-dial"
import { useFocus, type FocusMode } from "@/components/focus/focus-context"
import { SoundControl } from "@/components/focus/sound-control"
import { Pane } from "@/components/glass"
import { useSceneTone } from "@/components/scene/use-grade"
import { IconButton } from "@/components/ui/icon-button"
import { formatDuration } from "@/lib/focus/format"
import { useFocusToday, useLocalDate } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const MODES: FocusMode[] = ["pomodoro", "countup"]

export default function FocusPage() {
  const focus = useFocus()
  const { state } = focus
  const t = useT()
  const sceneTone = useSceneTone()
  const { data: today } = useFocusToday()
  const date = useLocalDate()
  const running = state.status === "running"
  const idle = state.status === "idle"
  const onBreak = state.phase !== "focus"
  const line = date
    ? t.focus.lines[Number(date.replaceAll("-", "")) % t.focus.lines.length]
    : ""

  return (
    <section
      aria-labelledby="focus-title"
      className={cn(
        "relative mx-auto flex min-h-svh max-w-[1248px] flex-col px-6 pt-[100px] pb-8",
        sceneTone === "night" ? "on-night" : "on-day"
      )}
    >
      <h1 id="focus-title" className="sr-only">
        {t.focus.title}
      </h1>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Pane radius={28} className="p-1">
          <div
            role="radiogroup"
            aria-label={t.focus.title}
            className="grid grid-cols-2 gap-1"
          >
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={state.mode === m}
                disabled={!idle && state.mode !== m}
                onClick={() => focus.setMode(m)}
                className={cn(
                  "h-11 rounded-full px-5 text-[15px] font-semibold transition-colors disabled:opacity-45",
                  state.mode === m
                    ? "btn-solid"
                    : "hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
                )}
              >
                {t.focus.modes[m]}
              </button>
            ))}
          </div>
        </Pane>
        {today && (
          <Pane
            radius={28}
            className="flex h-13 items-center gap-2.5 px-5 text-[15px] font-semibold"
            aria-label={t.focus.today}
          >
            <Timer size={17} strokeWidth={2.3} aria-hidden="true" />
            <span>{t.focus.today}</span>
            <span className="text-[var(--ink-2)]">·</span>
            <span>{formatDuration(today.seconds)}</span>
            <span className="text-[var(--ink-2)]">·</span>
            <span className="font-medium text-[var(--ink-2)]">
              {t.focus.sessions(today.sessions)}
            </span>
          </Pane>
        )}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6">
        <FocusDial />

        <div className="relative flex items-center gap-3">
          {!idle && (
            <IconButton
              label={t.focus.stop}
              onClick={focus.stop}
              className="size-12"
            >
              <Square size={18} strokeWidth={2.4} />
            </IconButton>
          )}
          {idle && state.mode === "pomodoro" && state.cycle > 0 && (
            <IconButton
              label={t.focus.reset}
              onClick={focus.reset}
              className="size-12"
            >
              <RotateCcw size={18} strokeWidth={2.4} />
            </IconButton>
          )}
          <button
            type="button"
            onClick={running ? focus.pause : focus.start}
            aria-label={
              running
                ? t.focus.pause
                : state.status === "paused"
                  ? t.focus.resume
                  : t.focus.start
            }
            className="btn-solid grid size-[72px] place-items-center rounded-full"
          >
            {running ? (
              <Pause size={28} strokeWidth={2.4} />
            ) : (
              <Play size={28} strokeWidth={2.4} className="translate-x-0.5" />
            )}
          </button>
          {onBreak && (
            <IconButton
              label={t.focus.skip}
              onClick={focus.skip}
              className="size-12"
            >
              <SkipForward size={18} strokeWidth={2.4} />
            </IconButton>
          )}
          {state.earnedBreak && state.earnedFocused && (
            <Pane
              near
              reveal={0}
              radius={28}
              tint={0.62}
              className="absolute top-full left-1/2 mt-5 flex w-max max-w-[90vw] -translate-x-1/2 flex-wrap items-center justify-center gap-3 py-2.5 pr-2.5 pl-6"
              role="status"
            >
              <span className="text-[15px] font-semibold">
                {t.focus.earned(
                  formatDuration(Math.round(state.earnedFocused / 1000)),
                  Math.round(state.earnedBreak / 60_000)
                )}
              </span>
              <button
                type="button"
                onClick={focus.dismissEarnedBreak}
                className="btn-ghost h-10 rounded-full px-4 text-[15px] font-semibold"
              >
                {t.focus.notNow}
              </button>
              <button
                type="button"
                onClick={focus.takeEarnedBreak}
                className="btn-solid h-10 rounded-full px-5 text-[15px] font-semibold"
              >
                {t.focus.takeBreak}
              </button>
            </Pane>
          )}
        </div>
      </div>

      {/* Three columns so the line sits on the true centre, whatever the sound control's width. */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-4 max-sm:grid-cols-1 max-sm:justify-items-center">
        <div className="justify-self-start max-sm:justify-self-center">
          <SoundControl />
        </div>
        <p className="pb-4 text-center text-[15px] font-medium text-[var(--ink-2)] italic">
          {line}
        </p>
        <span aria-hidden="true" />
      </div>
    </section>
  )
}
