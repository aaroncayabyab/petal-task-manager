import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

export function IconButton({
  label,
  onClick,
  children,
  className,
}: {
  label: string
  onClick: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "btn-ghost grid size-9 place-items-center rounded-full",
        className
      )}
    >
      {children}
    </button>
  )
}
