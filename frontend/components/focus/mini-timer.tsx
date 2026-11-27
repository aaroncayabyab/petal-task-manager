"use client"

import { Coffee, Timer } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { Pane } from "@/components/glass"
import { formatClock } from "@/lib/focus/format"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useFocus } from "./focus-context"

/** While a session is going, a small pill top-right on every other page; click to go back. */
export function MiniTimer() {
  const { state, display } = useFocus()
  const pathname = usePathname()
  const t = useT()
  if (state.status === "idle" || pathname.startsWith("/focus")) return null
  const onBreak = state.phase !== "focus"
  const label =
    state.status === "paused"
      ? t.focus.paused
      : onBreak
        ? t.focus.onBreak
        : t.focus.focusing
  const Icon = onBreak ? Coffee : Timer
  return (
    <Pane radius={24} near className="fixed top-5 right-5 z-40 h-12">
      <Link
        href="/focus/"
        aria-label={`${t.focus.open}: ${label} ${formatClock(display)}`}
        className="flex h-full items-center gap-2 pr-4 pl-3 text-[15px] font-semibold"
      >
        <span
          className={cn(
            "grid size-7 place-items-center rounded-full bg-accent text-ink",
            state.status === "running" && "mini-pulse"
          )}
        >
          <Icon size={15} strokeWidth={2.4} />
        </span>
        <span className="tabular-nums">{formatClock(display)}</span>
        <span className="font-medium text-[var(--ink-2)] max-sm:hidden">
          {label}
        </span>
      </Link>
    </Pane>
  )
}
