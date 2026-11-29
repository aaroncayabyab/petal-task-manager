"use client"

import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * A round, soft checkbox that blooms when ticked. `readOnly` draws the same tick without a
 * button, for things that can't change (archived tasks).
 */
export function Checkbox({
  checked,
  onChange,
  label,
  className,
  readOnly,
  square,
}: {
  checked: boolean
  onChange?: (checked: boolean) => void
  label: string
  className?: string
  readOnly?: boolean
  /** A smaller square tick, for checklist lines under a (round) subtask or to-do. */
  square?: boolean
}) {
  const shape = square ? "size-5 rounded-[6px]" : "size-6 rounded-full"
  if (readOnly)
    return (
      <span
        role="checkbox"
        aria-checked={checked}
        aria-disabled="true"
        aria-label={label}
        className={cn(
          "grid shrink-0 place-items-center border-2",
          shape,
          checked
            ? "border-accent-deep bg-accent"
            : "border-[color-mix(in_srgb,var(--ink)_45%,transparent)]",
          className
        )}
      >
        {checked && (
          <Check
            size={square ? 12 : 14}
            strokeWidth={3.4}
            className="text-ink"
          />
        )}
      </span>
    )
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange?.(!checked)}
      className={cn(
        "group/check relative grid shrink-0 place-items-center border-2 transition-all duration-200",
        shape,
        checked
          ? "scale-110 border-accent-deep bg-accent"
          : "border-[color-mix(in_srgb,var(--ink)_45%,transparent)] hover:border-accent-deep hover:bg-accent-soft",
        className
      )}
    >
      <Check
        size={square ? 12 : 14}
        strokeWidth={3.4}
        className={cn(
          "text-ink transition-all duration-200",
          checked
            ? "scale-100 opacity-100"
            : "scale-50 opacity-0 group-hover/check:scale-90 group-hover/check:opacity-40"
        )}
      />
      {checked && (
        <span className="petal-burst">
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <i key={a} style={{ "--a": `${a}deg` } as React.CSSProperties} />
          ))}
        </span>
      )}
    </button>
  )
}
