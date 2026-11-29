"use client"

import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Archive, CalendarHeart, Paperclip, ListChecks } from "lucide-react"

import { api, type Task } from "@/lib/api"
import { act } from "@/lib/hooks"
import { useI18n, useT } from "@/lib/i18n"
import { dueLabel } from "@/lib/time"
import { cn } from "@/lib/utils"
import { TagChip } from "./tag-chip"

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
  const t = useT()
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className="group/card relative"
    >
      <TaskCard
        task={task}
        done={done}
        onOpen={onOpen}
        className={cn(done && "pr-12", isDragging && "opacity-40")}
        {...attributes}
        {...listeners}
      />
      {/* Beside the card, not inside it, so it never starts a drag or opens the task. */}
      {done && !isDragging && (
        <button
          type="button"
          aria-label={t.task.archiveTask(task.title)}
          title={t.task.archiveNow}
          onClick={() => void act(() => api.archiveTask(task.id))}
          className="btn-ghost absolute top-2.5 right-2.5 grid size-9 place-items-center rounded-full opacity-0 group-focus-within/card:opacity-100 group-hover/card:opacity-100 focus-visible:opacity-100"
        >
          <Archive size={16} strokeWidth={2.4} />
        </button>
      )}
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
      {/* Long titles (even one long word) wrap and stop at two lines with an ellipsis; the
          open task shows all of it. Tags go on their own line below. */}
      <p
        title={task.title}
        className={cn(
          "line-clamp-2 text-[16px] leading-snug font-semibold [overflow-wrap:anywhere]",
          done && "text-[var(--ink-2)] line-through decoration-2"
        )}
      >
        {task.title}
      </p>
      {task.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.tags.map((tag) => (
            <TagChip key={tag.id} tag={tag} size="sm" />
          ))}
        </div>
      )}
      {(due || task.attachments.length > 0 || steps.length > 0) && (
        // Card details are a step below the title: 13px (the one exception to 15px+).
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] font-semibold">
          {due && (
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1 rounded-full px-2",
                due.tone === "late" && "bg-accent-deep text-on-accent-deep",
                due.tone === "today" && "bg-accent text-ink",
                due.tone === "soon" &&
                  "bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
              )}
            >
              <CalendarHeart size={13} strokeWidth={2.4} />
              {due.text}
            </span>
          )}
          {steps.length > 0 && (
            <span
              className="inline-flex items-center gap-1 text-[var(--ink-2)] tabular-nums"
              aria-label={t.task.subtaskProgress(stepsDone, steps.length)}
            >
              <ListChecks size={13} strokeWidth={2.4} />
              {stepsDone}/{steps.length}
            </span>
          )}
          {task.attachments.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[var(--ink-2)]">
              <Paperclip size={13} strokeWidth={2.4} />
              {task.attachments.length}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
