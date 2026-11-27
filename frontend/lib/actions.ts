"use client"

import { useCallback, useState } from "react"

import { useToast } from "@/components/toast"
import { api, type Task, type Todo } from "./api"
import { act } from "./hooks"
import { useT } from "./i18n"

/** Delay so the "leaving" animation can play before the row is refetched away. */
const LEAVE_MS = 380

/** Check things off with a short exit animation and an Undo toast. */
export function useCompletion() {
  const toast = useToast()
  const t = useT()
  const [leaving, setLeaving] = useState<Set<string>>(new Set())

  const mark = (key: string) => setLeaving((s) => new Set(s).add(key))
  const unmark = (key: string) =>
    setLeaving((s) => {
      const n = new Set(s)
      n.delete(key)
      return n
    })

  const completeTodo = useCallback(
    (todo: Todo) => {
      const key = `todo-${todo.id}`
      mark(key)
      setTimeout(async () => {
        await act(() => api.updateTodo(todo.id, { done: true }))
        unmark(key)
        toast({
          message: t.toast.todoDone,
          action: {
            label: t.common.undo,
            run: () => void act(() => api.updateTodo(todo.id, { done: false })),
          },
        })
      }, LEAVE_MS)
    },
    [toast, t]
  )

  const completeTask = useCallback(
    (task: Task, doneColumnId: number) => {
      const key = `task-${task.id}`
      const from = { column: task.column_id, index: task.position }
      mark(key)
      setTimeout(async () => {
        await act(() => api.moveTask(task.id, doneColumnId, 0))
        unmark(key)
        toast({
          message: t.toast.taskDone(task.title),
          action: from.column
            ? {
                label: t.common.undo,
                run: () =>
                  void act(() =>
                    api.moveTask(task.id, from.column!, from.index)
                  ),
              }
            : undefined,
        })
      }, LEAVE_MS)
    },
    [toast, t]
  )

  return { leaving, completeTodo, completeTask }
}
