"use client"

import { Trash2, type LucideIcon } from "lucide-react"
import { useState } from "react"

import { cn } from "@/lib/utils"

/**
 * A capsule that asks by changing: the first press turns it into its `confirmLabel`
 * ("Tap again to delete"), the second runs `onConfirm`. Moving focus away resets it.
 * `solid` is the main-action look (e.g. Restore); the default is a quiet delete. For bigger,
 * harder-to-undo deletes use ConfirmDialog.
 */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  icon: Icon = Trash2,
  solid,
  className,
  ...rest
}: {
  label: string
  confirmLabel: string
  onConfirm: () => unknown
  icon?: LucideIcon
  solid?: boolean
  className?: string
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "onBlur">) {
  const [armed, setArmed] = useState(false)
  return (
    <button
      type="button"
      {...rest}
      onClick={() => (armed ? void onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-4 font-semibold transition-colors",
        solid
          ? cn(
              "btn-solid px-6 text-[16px]",
              armed && "ring-2 ring-[var(--ink)]"
            )
          : cn(
              "text-[15px]",
              armed
                ? "bg-accent-deep text-on-accent-deep"
                : "btn-ghost text-accent-deep"
            ),
        className
      )}
    >
      <Icon size={16} strokeWidth={2.4} />
      {armed ? confirmLabel : label}
    </button>
  )
}
