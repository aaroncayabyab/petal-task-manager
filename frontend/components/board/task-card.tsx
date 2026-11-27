"use client"

import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { CalendarHeart, Paperclip, ListChecks } from "lucide-react"

import type { Task } from "@/lib/api"
import { useI18n } from "@/lib/i18n"
import { dueLabel } from "@/lib/time"
import { plainNotes } from "@/lib/links"
import { cn } from "@/lib/utils"

export const taskKey = (id: number) => `task-${id}`

export function SortableTaskCard({
  task,
  onOpen,
  done,
}: {
  task: Task
  onOpen: () => void
  done: boolean
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: taskKey(task.id),
    data: { type: "task" },
  })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <TaskCard
        task={task}
        done={done}
        onOpen={onOpen}
        className={cn(isDragging && "opacity-40")}
        {...attributes}
        {...listeners}
      />
    </li>
  )
}

export function TaskCard({
  task,
  done,
  onOpen,
  className,
  overlay,
  onKeyDown,
  ...rest
}: {
  task: Task
  done: boolean
  onOpen?: () => void
  className?: string
  overlay?: boolean
} & React.HTMLAttributes<HTMLDivElement>) {
  const { t, locale } = useI18n()
  const due =
    task.due_date && !done ? dueLabel(task.due_date, t.dates, locale) : null
  const steps = task.subtasks ?? []
  const stepsDone = steps.filter((s) => s.done).length
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={t.board.open(task.title)}
      onClick={onOpen}
      {...rest}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen?.() // Space is reserved for keyboard dragging
        onKeyDown?.(e)
      }}
      className={cn(
        "surface block w-full cursor-grab touch-none rounded-[20px] px-4 py-3.5 text-left transition-[transform,background-color] duration-200 select-none hover:-translate-y-px hover:bg-[var(--surface-hover)] active:cursor-grabbing",
        overlay && "rotate-[1.5deg] cursor-grabbing shadow-2xl",
        className
      )}
    >
      <p
        className={cn(
          "text-[16px] leading-snug font-semibold",
          done && "text-[var(--ink-2)] line-through decoration-2"
        )}
      >
        {task.title}
      </p>
      {task.description && (
        <p className="mt-1 line-clamp-2 text-[15px] leading-snug font-medium text-[var(--ink-2)]">
          {plainNotes(task.description)}
        </p>
      )}
      {(due || task.attachments.length > 0 || steps.length > 0) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[15px] font-semibold">
          {due && (
            <span
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5",
                due.tone === "late" && "bg-accent-deep text-on-accent-deep",
                due.tone === "today" && "bg-accent text-ink",
                due.tone === "soon" &&
                  "bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
              )}
            >
              <CalendarHeart size={14} strokeWidth={2.4} />
              {due.text}
            </span>
          )}
          {steps.length > 0 && (
            <span
              className="inline-flex items-center gap-1 text-[var(--ink-2)] tabular-nums"
              aria-label={t.task.subtaskProgress(stepsDone, steps.length)}
            >
              <ListChecks size={14} strokeWidth={2.4} />
              {stepsDone}/{steps.length}
            </span>
          )}
          {task.attachments.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[var(--ink-2)]">
              <Paperclip size={14} strokeWidth={2.4} />
              {task.attachments.length}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
