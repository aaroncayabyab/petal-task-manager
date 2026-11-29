"use client"

import { X } from "lucide-react"

import type { Tag } from "@/lib/api"
import { inkOn } from "@/lib/color"
import { cn } from "@/lib/utils"

/** A tag as a small coloured capsule, with an optional × to take it off. */
export function TagChip({
  tag,
  onRemove,
  removeLabel,
  className,
  size = "md",
}: {
  tag: Pick<Tag, "name" | "color">
  onRemove?: () => void
  removeLabel?: string
  className?: string
  /** "sm" for board card details (13px), a step below the card title. */
  size?: "md" | "sm"
}) {
  const ink = inkOn(tag.color)
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full font-semibold",
        size === "sm" ? "h-6 px-2 text-[13px]" : "h-7 px-2.5 text-[15px]",
        onRemove && "pr-1",
        className
      )}
      style={{ background: tag.color, color: ink }}
    >
      <span className="truncate">{tag.name}</span>
      {onRemove && (
        <button
          type="button"
          aria-label={removeLabel}
          onClick={onRemove}
          className="grid size-5 shrink-0 place-items-center rounded-full hover:bg-[color-mix(in_srgb,currentColor_18%,transparent)]"
        >
          <X size={13} strokeWidth={2.8} />
        </button>
      )}
    </span>
  )
}
