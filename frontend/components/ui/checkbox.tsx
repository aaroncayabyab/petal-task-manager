"use client"

import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

/** A round, soft checkbox that blooms when ticked. */
export function Checkbox({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  className?: string
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "group/check relative grid size-6 shrink-0 place-items-center rounded-full border-2 transition-all duration-200",
        checked
          ? "scale-110 border-accent-deep bg-accent"
          : "border-[color-mix(in_srgb,var(--ink)_45%,transparent)] hover:border-accent-deep hover:bg-accent-soft",
        className
      )}
    >
      <Check
        size={14}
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
