"use client"

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  CircleCheckBig,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { useRef, useState } from "react"

import { Pane } from "@/components/glass"
import { InlineAdd } from "@/components/ui/inline-add"
import { InlineEdit } from "@/components/ui/inline-edit"
import { api, type Column, type Task } from "@/lib/api"
import { act } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { useDismiss } from "@/lib/use-dismiss"
import { cn } from "@/lib/utils"
import { SortableTaskCard, taskKey } from "./task-card"

export const columnKey = (id: number) => `col-${id}`

export function BoardColumn({
  column,
  tasks,
  onOpenTask,
  canDelete,
}: {
  column: Column
  tasks: Task[]
  onOpenTask: (id: number) => void
  canDelete: boolean
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: columnKey(column.id),
    data: { type: "column" },
  })
  const [renaming, setRenaming] = useState(false)
  const t = useT()

  return (
    <Pane
      as="section"
      ref={setNodeRef}
      aria-label={column.name}
      tint={0.46}
      radius={32}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "flex max-h-[calc(100svh-250px)] w-[300px] shrink-0 flex-col p-3 pt-4",
        isDragging && "z-20 opacity-90"
      )}
    >
      <header className="flex items-center gap-2 px-2 pb-3">
        <button
          {...attributes}
          {...listeners}
          aria-label={t.board.reorderColumn(column.name)}
          className="grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-full text-[var(--ink-2)] active:cursor-grabbing"
        >
          {column.is_done ? (
            <CircleCheckBig
              size={18}
              strokeWidth={2.4}
              className="text-accent-deep"
            />
          ) : (
            <span className="size-3 rounded-full bg-accent ring-2 ring-[var(--surface)]" />
          )}
        </button>
        <InlineEdit
          value={column.name}
          label={t.board.column(column.name)}
          editing={renaming}
          onEditingChange={setRenaming}
          onSave={(name) =>
            void act(() => api.updateColumn(column.id, { name }))
          }
          className="flex-1 truncate text-[17px] font-semibold"
        />
        <span className="grid h-7 min-w-7 place-items-center rounded-full bg-[color-mix(in_srgb,var(--ink)_9%,transparent)] px-2 text-[15px] font-semibold">
          {tasks.length}
        </span>
        <ColumnMenu
          column={column}
          canDelete={canDelete}
          onRename={() => setRenaming(true)}
        />
      </header>

      <SortableContext
        items={tasks.map((t) => taskKey(t.id))}
        strategy={verticalListSortingStrategy}
      >
        <ul className="pane-scroll flex min-h-16 flex-1 flex-col gap-2.5 overflow-y-auto px-1 pt-0.5 pb-2">
          {tasks.map((t) => (
            <SortableTaskCard
              key={t.id}
              task={t}
              done={column.is_done}
              onOpen={() => onOpenTask(t.id)}
            />
          ))}
          {tasks.length === 0 && (
            <li className="grid h-16 place-items-center rounded-[20px] border-2 border-dashed border-[var(--hairline)] text-[15px] font-medium text-[var(--ink-2)]">
              {column.is_done ? t.board.doneRests : t.board.dropHere}
            </li>
          )}
        </ul>
      </SortableContext>

      {!column.is_done && <AddTask columnId={column.id} />}
      {column.is_done && tasks.length > 0 && (
        <p className="px-2 pt-2 pb-1 text-[15px] font-medium text-[var(--ink-2)]">
          {t.board.archivedAfter}
        </p>
      )}
    </Pane>
  )
}

function AddTask({ columnId }: { columnId: number }) {
  const [open, setOpen] = useState(false)
  const t = useT()
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="btn-ghost mt-1 flex h-11 items-center gap-2 rounded-full px-3 text-[15px] font-semibold"
      >
        <Plus size={18} strokeWidth={2.5} /> {t.board.addTask}
      </button>
    )
  }
  return (
    <div className="mt-1 px-1">
      <InlineAdd
        label={t.board.newTask}
        placeholder={t.board.taskPlaceholder}
        maxLength={200}
        onSubmit={(title) =>
          act(() => api.addTask({ title, column_id: columnId }))
        }
        onClose={() => setOpen(false)}
      />
    </div>
  )
}

function ColumnMenu({
  column,
  canDelete,
  onRename,
}: {
  column: Column
  canDelete: boolean
  onRename: () => void
}) {
  const [open, setOpen] = useState(false)
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(open, () => setOpen(false), ref)

  const item =
    "flex h-11 w-full items-center gap-2.5 rounded-[14px] px-3 text-left text-[15px] font-semibold hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] disabled:opacity-45 disabled:hover:bg-transparent"
  return (
    <div ref={ref} className="relative">
      <button
        aria-label={t.board.options(column.name)}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost grid size-8 place-items-center rounded-full"
      >
        <MoreHorizontal size={18} strokeWidth={2.4} />
      </button>
      {open && (
        <div
          role="menu"
          className="surface absolute top-10 right-0 z-30 w-60 rounded-[20px] p-1.5"
        >
          <button
            role="menuitem"
            className={item}
            onClick={() => (setOpen(false), onRename())}
          >
            <Pencil size={16} strokeWidth={2.3} /> {t.board.rename}
          </button>
          {!column.is_done && (
            <button
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false)
                void act(() => api.updateColumn(column.id, { is_done: true }))
              }}
            >
              <CircleCheckBig size={16} strokeWidth={2.3} /> {t.board.useAsDone}
            </button>
          )}
          <button
            role="menuitem"
            className={cn(item, "text-accent-deep")}
            disabled={!canDelete || column.is_done}
            title={column.is_done ? t.board.pickOtherDone : undefined}
            onClick={() => {
              setOpen(false)
              void act(() => api.deleteColumn(column.id))
            }}
          >
            <Trash2 size={16} strokeWidth={2.3} /> {t.board.deleteColumn}
          </button>
        </div>
      )}
    </div>
  )
}
