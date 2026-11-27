"use client"

import { RotateCcw, Trash2 } from "lucide-react"

import { Pane } from "@/components/glass"
import { PageHeader } from "@/components/page-header"
import { PetalMark } from "@/components/petal-mark"
import { IconButton } from "@/components/ui/icon-button"
import { api, type Task, type Todo } from "@/lib/api"
import { act, useArchive } from "@/lib/hooks"
import { useI18n, useT, type Messages } from "@/lib/i18n"
import { relativeDay } from "@/lib/time"

/** Group items under "Today", "Yesterday", "Mon, Nov 23"… by a timestamp. */
function byDay<T>(
  items: T[],
  at: (item: T) => string | null,
  t: Messages,
  locale: string
): [string, T[]][] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const ts = at(item)
    if (!ts) continue
    const key = relativeDay(ts, t.dates, locale)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups]
}

export default function CompletedPage() {
  const { data } = useArchive()
  const { t, locale } = useI18n()

  return (
    <section className="mx-auto max-w-[1248px] px-6 pt-[124px] pb-16">
      <PageHeader title={t.archive.title} lead={t.archive.lead} />
      {data && (
        <div className="mt-8 flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
          <ArchivePane
            label={t.archive.todos}
            reveal={60}
            empty={t.archive.todosEmpty}
            groups={byDay(data.todos, (todo) => todo.done_at, t, locale)}
            render={(todo: Todo) => todo.text}
            onRestore={(todo) =>
              act(() => api.updateTodo(todo.id, { done: false }))
            }
            onDelete={(todo) => act(() => api.deleteTodo(todo.id))}
          />
          <ArchivePane
            label={t.archive.tasks}
            reveal={140}
            empty={t.archive.tasksEmpty}
            groups={byDay(data.tasks, (task) => task.archived_at, t, locale)}
            render={(task: Task) => task.title}
            onRestore={(task) => act(() => api.restoreTask(task.id))}
            onDelete={(task) => act(() => api.deleteTask(task.id))}
          />
        </div>
      )}
    </section>
  )
}

function ArchivePane<T extends { id: number }>({
  label,
  reveal,
  empty,
  groups,
  render,
  onRestore,
  onDelete,
}: {
  label: string
  reveal: number
  empty: string
  groups: [string, T[]][]
  render: (item: T) => string
  onRestore: (item: T) => unknown
  onDelete: (item: T) => unknown
}) {
  const count = groups.reduce((n, [, items]) => n + items.length, 0)
  const t = useT()
  return (
    <Pane
      as="article"
      aria-label={label}
      reveal={reveal}
      tint={0.46}
      className="flex max-h-[calc(100svh-300px)] flex-col p-7 lg:col-span-6"
    >
      <h2 className="flex items-baseline justify-between text-[15px] font-semibold">
        {label}
        <span className="font-medium text-[var(--ink-2)]">{count}</span>
      </h2>
      {count === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <PetalMark size={36} className="cute-sway" />
          <p className="text-[15px] font-medium text-[var(--ink-2)]">{empty}</p>
        </div>
      ) : (
        <div className="pane-scroll mt-3 -mr-3 overflow-y-auto pr-3">
          {groups.map(([day, items]) => (
            <section key={day} className="mt-3">
              <h3 className="mb-1 text-[15px] font-semibold text-[var(--ink-2)]">
                {day}
              </h3>
              <ul>
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="group flex min-h-12 items-center gap-2"
                  >
                    <span className="flex-1 text-[17px] leading-snug font-medium">
                      {render(item)}
                    </span>
                    <div className="flex">
                      <IconButton
                        label={t.archive.restore(render(item))}
                        onClick={() => void onRestore(item)}
                      >
                        <RotateCcw size={16} strokeWidth={2.3} />
                      </IconButton>
                      <IconButton
                        label={t.archive.deleteForever(render(item))}
                        onClick={() => void onDelete(item)}
                      >
                        <Trash2 size={16} strokeWidth={2.3} />
                      </IconButton>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Pane>
  )
}
