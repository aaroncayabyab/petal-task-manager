"use client"

import { ChevronRight, ListChecks, ListPlus, Trash2 } from "lucide-react"
import { useState, type ReactNode } from "react"

import { QuickAdd } from "@/components/quick-add"
import { Checkbox } from "@/components/ui/checkbox"
import { IconButton } from "@/components/ui/icon-button"
import { InlineEdit } from "@/components/ui/inline-edit"
import { api, type Subtask, type Task } from "@/lib/api"
import { act } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { useStoredFlag } from "@/lib/use-stored-flag"
import { cn } from "@/lib/utils"
import { SectionLabel } from "./section-label"

/**
 * Optional steps inside a task, like a small to-do list. Each step can have its own
 * checklist, collapsed under it. Changes save straight away (like attachments).
 * `readOnly` shows them as they were (archived tasks).
 */
export function Subtasks({
  task,
  readOnly,
}: {
  task: Task
  readOnly?: boolean
}) {
  const t = useT()
  const steps = task.subtasks
  const done = steps.filter((s) => s.done).length
  if (readOnly && steps.length === 0) return null

  return (
    <section className="flex flex-col gap-2" aria-labelledby="subtasks-label">
      <div className="flex items-baseline justify-between">
        <SectionLabel icon={ListChecks} id="subtasks-label">
          {t.task.subtasks}
        </SectionLabel>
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
              <SubtaskRow key={s.id} step={s} readOnly={readOnly} />
            ))}
          </ul>
        </>
      )}
      {!readOnly && (
        <QuickAdd
          placeholder={t.task.subtaskAdd}
          onAdd={(text) => act(() => api.addSubtask(task.id, text))}
        />
      )}
    </section>
  )
}

/** A step, and its checklist when expanded (remembered per step on this Mac). */
function SubtaskRow({ step, readOnly }: { step: Subtask; readOnly?: boolean }) {
  const t = useT()
  const items = step.items
  const [expanded, setExpanded] = useStoredFlag(
    `petal-subtask-open-${step.id}`,
    false
  )
  // "Add checklist" on a step without one opens an empty checklist with its field ready.
  const [adding, setAdding] = useState(false)
  const open = (expanded && items.length > 0) || adding
  const itemsDone = items.filter((i) => i.done).length

  return (
    <li className="flex flex-col">
      <CheckRow
        text={step.text}
        done={step.done}
        readOnly={readOnly}
        onToggle={(done) => api.updateSubtask(step.id, { done })}
        onRename={(text) => api.updateSubtask(step.id, { text })}
        onDelete={() => api.deleteSubtask(step.id)}
        textClass="text-[18px]"
        lead={
          items.length > 0 || adding ? (
            <button
              type="button"
              aria-expanded={open}
              aria-label={
                open
                  ? t.task.hideChecklist(step.text)
                  : t.task.showChecklist(step.text)
              }
              onClick={() => {
                setExpanded(!open)
                setAdding(false)
              }}
              className="btn-ghost -mx-1 grid size-7 shrink-0 place-items-center rounded-full"
            >
              <ChevronRight
                size={16}
                strokeWidth={2.6}
                className={cn(
                  "transition-transform duration-200",
                  open && "rotate-90"
                )}
              />
            </button>
          ) : (
            <span aria-hidden="true" className="-mx-1 size-7 shrink-0" />
          )
        }
        trail={
          items.length > 0 && (
            <span
              className="text-[15px] font-medium text-[var(--ink-2)] tabular-nums"
              aria-label={t.task.subtaskProgress(itemsDone, items.length)}
            >
              {itemsDone}/{items.length}
            </span>
          )
        }
        actions={
          items.length === 0 &&
          !adding && (
            <IconButton
              label={t.task.addChecklist(step.text)}
              onClick={() => {
                setAdding(true)
                setExpanded(true)
              }}
            >
              <ListPlus size={16} strokeWidth={2.3} />
            </IconButton>
          )
        }
      />

      {open && (
        <div className="mb-2 ml-[52px] flex flex-col gap-1">
          {items.length > 0 && (
            <ul className="flex flex-col">
              {items.map((item) => (
                <li key={item.id}>
                  <CheckRow
                    text={item.text}
                    done={item.done}
                    readOnly={readOnly}
                    onToggle={(done) =>
                      api.updateSubtaskItem(item.id, { done })
                    }
                    onRename={(text) =>
                      api.updateSubtaskItem(item.id, { text })
                    }
                    onDelete={() => api.deleteSubtaskItem(item.id)}
                    textClass="text-[16px]"
                    square
                  />
                </li>
              ))}
            </ul>
          )}
          {!readOnly && (
            <QuickAdd
              autoFocus={adding}
              placeholder={t.task.checklistAdd}
              onAdd={(text) => act(() => api.addSubtaskItem(step.id, text))}
              className="h-11 rounded-[18px]"
            />
          )}
        </div>
      )}
    </li>
  )
}

/**
 * One tickable line (a step or a checklist item): tick, text editable in place, and a
 * delete that shows on hover. Read-only draws the tick and text only.
 */
function CheckRow({
  text,
  done,
  readOnly,
  onToggle,
  onRename,
  onDelete,
  textClass,
  square,
  lead,
  trail,
  actions,
}: {
  text: string
  done: boolean
  readOnly?: boolean
  onToggle: (done: boolean) => Promise<unknown>
  onRename: (text: string) => Promise<unknown>
  onDelete: () => Promise<unknown>
  textClass: string
  square?: boolean
  lead?: ReactNode
  trail?: ReactNode
  actions?: ReactNode
}) {
  const t = useT()
  return (
    <div className="group/row -mx-2 flex min-h-11 items-center gap-3 rounded-full px-2">
      {lead}
      <Checkbox
        checked={done}
        label={text}
        readOnly={readOnly}
        square={square}
        onChange={(checked) => void act(() => onToggle(checked))}
      />
      <InlineEdit
        value={text}
        label={text}
        readOnly={readOnly}
        onSave={(next) => next.trim() && void act(() => onRename(next.trim()))}
        className={cn(
          "flex-1 truncate leading-snug font-medium",
          done && "text-[var(--ink-2)] line-through decoration-2",
          textClass
        )}
      />
      {trail}
      {!readOnly && (
        <div className="flex opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100">
          {actions}
          <IconButton
            label={t.task.subtaskDelete(text)}
            onClick={() => void act(onDelete)}
          >
            <Trash2 size={16} strokeWidth={2.3} />
          </IconButton>
        </div>
      )}
    </div>
  )
}
