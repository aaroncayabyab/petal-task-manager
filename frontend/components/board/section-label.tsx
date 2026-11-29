import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/** The small icon + label heading over each part of a task (Due date, Tags, Notes…). */
export function SectionLabel({
  icon: Icon,
  id,
  className,
  children,
}: {
  icon: LucideIcon
  id?: string
  className?: string
  children: ReactNode
}) {
  return (
    <span
      id={id}
      className={cn(
        "flex items-center gap-2 text-[15px] font-semibold",
        className
      )}
    >
      <Icon size={16} strokeWidth={2.4} /> {children}
    </span>
  )
}
