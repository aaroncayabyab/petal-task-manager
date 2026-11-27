"use client"

import { ListChecks, Trash2 } from "lucide-react"

import { QuickAdd } from "@/components/quick-add"
import { Checkbox } from "@/components/ui/checkbox"
import { IconButton } from "@/components/ui/icon-button"
import { InlineEdit } from "@/components/ui/inline-edit"
import { api, type Task } from "@/lib/api"
import { act } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

/**
 * Optional checklist steps inside a task, like a small to-do list. Changes save straight
 * away (like attachments), so they don't wait for the dialog's Save.
 */
export function Subtasks({ task }: { task: Task }) {
  const t = useT()
  const steps = task.subtasks
  const done = steps.filter((s) => s.done).length

  return (
    <section className="flex flex-col gap-2" aria-labelledby="subtasks-label">
      <div className="flex items-baseline justify-between">
        <span
          id="subtasks-label"
          className="flex items-center gap-2 text-[15px] font-semibold"
        >
          <ListChecks size={16} strokeWidth={2.4} /> {t.task.subtasks}
        </span>
        {steps.length > 0 && (
          <span className="text-[15px] font-medium text-[var(--ink-2)] tabular-nums">
            {t.task.subtaskProgress(done, steps.length)}
          </span>
        )}
      </div>
      {steps.length > 0 && (
        <>
          <div
            aria-hidden="true"
            className="h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink)_10%,transparent)]"
          >
            <div
              className="h-full rounded-full bg-[var(--ink)] transition-[width] duration-300"
              style={{ width: `${(done / steps.length) * 100}%` }}
            />
          </div>
          <ul className="flex flex-col">
            {steps.map((s) => (
              <li
                key={s.id}
                className="group/step -mx-2 flex min-h-11 items-center gap-3 rounded-full px-2"
              >
                <Checkbox
                  checked={s.done}
                  label={s.text}
                  onChange={(checked) =>
                    void act(() => api.updateSubtask(s.id, { done: checked }))
                  }
                />
                <InlineEdit
                  value={s.text}
                  label={s.text}
                  onSave={(text) =>
                    text.trim() &&
                    void act(() =>
                      api.updateSubtask(s.id, { text: text.trim() })
                    )
                  }
                  className={cn(
                    "flex-1 truncate text-[18px] leading-snug font-medium",
                    s.done && "text-[var(--ink-2)] line-through decoration-2"
                  )}
                />
                <IconButton
                  label={t.task.subtaskDelete(s.text)}
                  onClick={() => void act(() => api.deleteSubtask(s.id))}
                  className="opacity-0 group-focus-within/step:opacity-100 group-hover/step:opacity-100"
                >
                  <Trash2 size={16} strokeWidth={2.3} />
                </IconButton>
              </li>
            ))}
          </ul>
        </>
      )}
      <QuickAdd
        placeholder={t.task.subtaskAdd}
        onAdd={(text) => act(() => api.addSubtask(task.id, text))}
      />
    </section>
  )
}
