"use client"

/**
 * Drag and drop for the board. Tasks move within and across columns; columns reorder
 * horizontally. While a drag is live we keep a local `containers` map so cards visibly
 * hop between columns; on drop we send one move to the API and refresh.
 *
 * Working columns keep dated tasks on top, soonest first (the server orders them the same
 * way), so dragging only rearranges undated cards; a dated card settles into its date slot.
 * `matches` hides cards that don't fit the search/tag filter; moves still count every task.
 */

import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable"
import { useMemo, useState } from "react"
import { mutate } from "swr"

import { useTone } from "@/components/scene/use-grade"
import { api, type Board as BoardData, type Task } from "@/lib/api"
import { act } from "@/lib/hooks"
import { BoardColumn, columnKey } from "./column"
import { TaskCard, taskKey } from "./task-card"

type Containers = Record<number, number[]> // column id -> ordered task ids

const parse = (key: string | number) => {
  const [kind, id] = String(key).split("-")
  return { kind: kind as "task" | "col", id: Number(id) }
}

/** Dated tasks first, soonest on top; undated ones keep their order (the sort is stable). */
/** Keep in step with `by_due_date` in backend/src/petal/ordering.py. */
function byDueDate(ids: number[], tasks: Map<number, Task>): number[] {
  // ISO dates sort as text; "~" sorts after any digit, so undated tasks go last.
  const key = (id: number) => tasks.get(id)?.due_date ?? "~"
  return [...ids].sort((a, b) =>
    key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0
  )
}

function toContainers(board: BoardData, tasks: Map<number, Task>): Containers {
  const out: Containers = Object.fromEntries(
    board.columns.map((c) => [c.id, [] as number[]])
  )
  for (const t of [...board.tasks].sort((a, b) => a.position - b.position)) {
    if (t.column_id != null) out[t.column_id]?.push(t.id)
  }
  for (const c of board.columns)
    if (!c.is_done) out[c.id] = byDueDate(out[c.id], tasks)
  return out
}

export function Board({
  board,
  onOpenTask,
  matches,
}: {
  board: BoardData
  onOpenTask: (id: number) => void
  /** The search/tag filter; cards it rejects are hidden. */
  matches?: (task: Task) => boolean
}) {
  const tone = useTone()
  const [live, setLive] = useState<Containers | null>(null)
  const [active, setActive] = useState<{
    kind: "task" | "col"
    id: number
  } | null>(null)
  const tasksById = useMemo(
    () => new Map(board.tasks.map((t) => [t.id, t])),
    [board.tasks]
  )
  const containers = useMemo(
    () => live ?? toContainers(board, tasksById),
    [live, board, tasksById]
  )
  const columnIds = board.columns.map((c) => columnKey(c.id))

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    })
  )

  // Columns only collide with columns. Tasks prefer the nearest card; the column itself
  // (whose big rect often wins) only counts when it has no cards, i.e. drop-to-empty.
  const collisions: CollisionDetection = (args) => {
    const only = (keep: (key: { kind: string; id: number }) => boolean) => ({
      ...args,
      droppableContainers: args.droppableContainers.filter((d) =>
        keep(parse(d.id))
      ),
    })
    if (active?.kind === "col")
      return closestCenter(only((k) => k.kind === "col"))
    const hits = closestCorners(args)
    const top = hits[0] && parse(hits[0].id)
    if (top?.kind === "col" && containers[top.id]?.length) {
      const cards = containers[top.id]
      const inner = closestCorners(
        only((k) => k.kind === "task" && cards.includes(k.id))
      )
      if (inner.length) return inner
    }
    return hits
  }

  const containerOf = (key: string | number, map: Containers) => {
    const { kind, id } = parse(key)
    if (kind === "col") return id
    return Number(Object.keys(map).find((c) => map[Number(c)].includes(id)))
  }

  const onDragStart = ({ active }: DragStartEvent) => {
    setActive(parse(active.id))
    setLive(toContainers(board, tasksById))
  }

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || parse(active.id).kind !== "task") return
    setLive((map) => {
      if (!map) return map
      const from = containerOf(active.id, map)
      const to = containerOf(over.id, map)
      if (Number.isNaN(from) || Number.isNaN(to) || from === to) return map
      const taskId = parse(active.id).id
      const target = map[to]
      const overIndex =
        parse(over.id).kind === "task"
          ? target.indexOf(parse(over.id).id)
          : target.length
      return {
        ...map,
        [from]: map[from].filter((id) => id !== taskId),
        [to]: [
          ...target.slice(0, overIndex),
          taskId,
          ...target.slice(overIndex),
        ],
      }
    })
  }

  const onDragEnd = ({ active: a, over }: DragEndEvent) => {
    const map = live
    setActive(null)
    setLive(null)
    if (!over || !map) return
    const dragged = parse(a.id)

    if (dragged.kind === "col") {
      if (a.id === over.id) return
      const ids = board.columns.map((c) => c.id)
      const next = arrayMove(
        ids,
        ids.indexOf(dragged.id),
        ids.indexOf(parse(over.id).id)
      )
      const byId = new Map(board.columns.map((c) => [c.id, c]))
      void mutate(
        "/api/board",
        {
          ...board,
          columns: next.map((id, i) => ({ ...byId.get(id)!, position: i })),
        },
        { revalidate: false }
      )
      void act(() => api.reorderColumns(next))
      return
    }

    const col = containerOf(a.id, map)
    if (Number.isNaN(col)) return
    let order = map[col]
    const overParsed = parse(over.id)
    if (
      overParsed.kind === "task" &&
      overParsed.id !== dragged.id &&
      order.includes(overParsed.id)
    ) {
      order = arrayMove(
        order,
        order.indexOf(dragged.id),
        order.indexOf(overParsed.id)
      )
    }
    const done = board.columns.find((c) => c.id === col)?.is_done
    if (!done) order = byDueDate(order, tasksById) // a dated card snaps to its date slot
    const index = order.indexOf(dragged.id)
    const original = tasksById.get(dragged.id)
    const before = toContainers(board, tasksById)[col] ?? []
    if (original?.column_id === col && before.indexOf(dragged.id) === index)
      return

    // Optimistic: rewrite positions/columns locally, then confirm with the server.
    const nextTasks: Task[] = board.tasks.map((t) => {
      for (const [c, ids] of Object.entries({ ...map, [col]: order })) {
        const i = ids.indexOf(t.id)
        if (i !== -1) {
          const moved = t.id === dragged.id
          return {
            ...t,
            column_id: Number(c),
            position: i,
            done_at: moved
              ? done
                ? (t.done_at ?? new Date().toISOString())
                : null
              : t.done_at,
          }
        }
      }
      return t
    })
    void mutate(
      "/api/board",
      { ...board, tasks: nextTasks },
      { revalidate: false }
    )
    void act(() => api.moveTask(dragged.id, col, index))
  }

  const activeTask =
    active?.kind === "task" ? tasksById.get(active.id) : undefined

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisions}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => (setActive(null), setLive(null))}
    >
      <SortableContext
        items={columnIds}
        strategy={horizontalListSortingStrategy}
      >
        <div className="flex w-max items-start gap-5">
          {board.columns.map((c) => {
            const all = (containers[c.id] ?? [])
              .map((id) => tasksById.get(id)!)
              .filter(Boolean)
            // Deleting a column moves its tasks where the server will: the first other
            // column that isn't Done.
            const moveTo =
              board.columns.find((o) => o.id !== c.id && !o.is_done) ??
              board.columns.find((o) => o.id !== c.id)
            return (
              <BoardColumn
                key={c.id}
                column={c}
                tasks={matches ? all.filter(matches) : all}
                total={all.length}
                moveTo={moveTo?.name}
                onOpenTask={onOpenTask}
                canDelete={board.columns.length > 1}
              />
            )
          })}
        </div>
      </SortableContext>
      <DragOverlay
        // Only tasks have an overlay. The drop animation hides the dragged element while it
        // plays, so for a column (which has no overlay) it would blank the column for a
        // frame: the flicker on drop.
        dropAnimation={
          active?.kind === "task"
            ? { duration: 220, easing: "cubic-bezier(0.18, 0.9, 0.22, 1.08)" }
            : null
        }
      >
        {activeTask && (
          <div
            className={tone === "night" ? "tone-night w-[276px]" : "w-[276px]"}
          >
            <TaskCard
              task={activeTask}
              overlay
              done={
                !!board.columns.find(
                  (c) =>
                    c.id === containerOf(taskKey(activeTask.id), containers)
                )?.is_done
              }
            />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}
