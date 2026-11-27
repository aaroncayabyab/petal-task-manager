"use client"

import { cn } from "@/lib/utils"
import { formatClock } from "@/lib/focus/format"
import { useSettings } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { useFocus, type Phase } from "./focus-context"

const PHASES: Phase[] = ["focus", "break", "long"]
const R = 196
const C = 2 * Math.PI * R

/** The ring, the phase tabs and the big clock, centred inside it. */
export function FocusDial() {
  const { state, display, progress, setPhase } = useFocus()
  const { data: settings } = useSettings()
  const t = useT()
  const idle = state.status === "idle"
  const every = settings?.long_break_every ?? 4

  return (
    <div className="relative mx-auto grid aspect-square w-[min(440px,82vw)] place-items-center">
      <svg
        viewBox="0 0 440 440"
        className="absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="220"
          cy="220"
          r={R}
          fill="none"
          style={{ stroke: "color-mix(in srgb, var(--ink) 26%, transparent)" }}
          strokeWidth="7"
        />
        <circle
          cx="220"
          cy="220"
          r={R}
          fill="none"
          style={{ stroke: "var(--ring-progress)" }}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - progress)}
          className={cn(
            state.status === "running" &&
              "transition-[stroke-dashoffset] duration-300 ease-linear"
          )}
        />
      </svg>

      <div className="relative flex flex-col items-center gap-3 px-6 text-center">
        {state.mode === "pomodoro" ? (
          <div
            role="radiogroup"
            aria-label={t.focus.modes.pomodoro}
            className="flex gap-1"
          >
            {PHASES.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={state.phase === p}
                disabled={!idle && state.phase !== p}
                onClick={() => setPhase(p)}
                className={cn(
                  "h-9 rounded-full px-3.5 text-[15px] font-semibold transition-colors disabled:opacity-40",
                  state.phase === p
                    ? "bg-[color-mix(in_srgb,var(--accent)_70%,transparent)] text-ink"
                    : "text-[var(--ink-2)] hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
                )}
              >
                {t.focus.phases[p]}
              </button>
            ))}
          </div>
        ) : (
          <p className="h-9 text-[15px] leading-9 font-semibold text-[var(--ink-2)]">
            {state.phase === "focus"
              ? t.focus.modes.countup
              : t.focus.phases.break}
          </p>
        )}

        <p
          aria-live="off"
          className="text-[clamp(84px,12vw,124px)] leading-[0.92] font-light tracking-[-0.05em] tabular-nums"
        >
          {formatClock(display)}
        </p>

        {/* Always present (invisible for Count up) so the clock never moves between modes. */}
        <div
          className={cn(
            "flex h-2 items-center gap-1.5",
            state.mode !== "pomodoro" && "invisible"
          )}
          aria-label={t.focus.cycle((state.cycle % every) + 1, every)}
          role="img"
          aria-hidden={state.mode !== "pomodoro"}
        >
          {Array.from({ length: every }, (_, i) => (
            <span
              key={i}
              className={cn(
                "size-2 rounded-full",
                i < state.cycle % every
                  ? "bg-accent-deep"
                  : "bg-[color-mix(in_srgb,var(--ink)_18%,transparent)]"
              )}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
