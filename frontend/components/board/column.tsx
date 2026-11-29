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
  Palette,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { useState } from "react"
import { mutate } from "swr"

import { Pane } from "@/components/glass"
import { ColorPicker } from "@/components/ui/color-picker"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { InlineAdd } from "@/components/ui/inline-add"
import { InlineEdit } from "@/components/ui/inline-edit"
import { api, type Board, type Column, type Task } from "@/lib/api"
import { act } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { useMenu } from "@/lib/use-menu"
import { cn } from "@/lib/utils"
import { SortableTaskCard, taskKey } from "./task-card"

export const columnKey = (id: number) => `col-${id}`

const DEFAULT_COLUMN_COLOR = "#f4a6b8" // where the picker starts for a theme-coloured dot

export function BoardColumn({
  column,
  tasks,
  total,
  moveTo,
  onOpenTask,
  canDelete,
}: {
  column: Column
  /** The cards to show (the filter may hide some). */
  tasks: Task[]
  /** Every task in the column, shown or not. */
  total: number
  /** Where this column's tasks go if it's deleted. */
  moveTo?: string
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
              style={column.color ? { color: column.color } : undefined}
            />
          ) : (
            <span
              className="size-3 rounded-full bg-accent ring-2 ring-[var(--surface)]"
              style={column.color ? { background: column.color } : undefined}
            />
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
          total={total}
          moveTo={moveTo}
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
            <li className="grid h-16 place-items-center rounded-[20px] border-2 border-dashed border-[var(--hairline)] px-3 text-center text-[15px] font-medium text-[var(--ink-2)]">
              {total > 0
                ? t.board.noMatches
                : column.is_done
                  ? t.board.doneRests
                  : t.board.dropHere}
            </li>
          )}
        </ul>
      </SortableContext>

      {!column.is_done && <AddTask columnId={column.id} />}
      {column.is_done && total > 0 && (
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
  total,
  moveTo,
  onRename,
}: {
  column: Column
  canDelete: boolean
  total: number
  moveTo?: string
  onRename: () => void
}) {
  const [picking, setPicking] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const t = useT()
  const { open, ref, close, toggle } = useMenu(() => setPicking(false))

  const setColor = (color: string | null) => {
    void mutate(
      "/api/board",
      (b?: Board) =>
        b && {
          ...b,
          columns: b.columns.map((c) =>
            c.id === column.id ? { ...c, color } : c
          ),
        },
      { revalidate: false }
    )
    void act(() => api.updateColumn(column.id, { color }))
  }

  return (
    <div ref={ref} className="relative">
      <button
        aria-label={t.board.options(column.name)}
        aria-expanded={open}
        onClick={toggle}
        className="btn-ghost grid size-8 place-items-center rounded-full"
      >
        <MoreHorizontal size={18} strokeWidth={2.4} />
      </button>
      {open && picking && (
        <div
          role="dialog"
          aria-label={t.board.columnColor(column.name)}
          className="menu-solid absolute top-10 right-0 z-30 flex w-72 flex-col gap-3 rounded-[20px] p-4"
        >
          <ColorPicker
            value={column.color ?? DEFAULT_COLUMN_COLOR}
            onChange={setColor}
          />
          <div className="flex justify-between gap-2">
            <button
              type="button"
              disabled={!column.color}
              onClick={() => setColor(null)}
              className="btn-ghost h-10 rounded-full px-3 text-[15px] font-semibold disabled:opacity-45"
            >
              {t.color.useTheme}
            </button>
            <button
              type="button"
              onClick={close}
              className="btn-solid h-10 rounded-full px-5 text-[15px] font-semibold"
            >
              {t.common.done}
            </button>
          </div>
        </div>
      )}
      {open && !picking && (
        <div
          role="menu"
          className="menu-solid absolute top-10 right-0 z-30 w-60 rounded-[20px] p-1.5"
        >
          <button
            role="menuitem"
            className="menu-item"
            onClick={() => (close(), onRename())}
          >
            <Pencil size={16} strokeWidth={2.3} /> {t.board.rename}
          </button>
          <button
            role="menuitem"
            className="menu-item"
            onClick={() => setPicking(true)}
          >
            <Palette size={16} strokeWidth={2.3} /> {t.board.color}
          </button>
          <button
            role="menuitem"
            className="menu-item text-accent-deep"
            disabled={!canDelete || column.is_done}
            title={column.is_done ? t.board.doneStays : undefined}
            onClick={() => (close(), setConfirming(true))}
          >
            <Trash2 size={16} strokeWidth={2.3} /> {t.board.deleteColumn}
          </button>
        </div>
      )}
      {confirming && (
        <ConfirmDialog
          title={t.board.deleteColumnTitle(column.name)}
          body={
            total > 0 && moveTo
              ? t.board.deleteColumnMoves(total, moveTo)
              : t.board.deleteColumnEmpty
          }
          cancelLabel={t.settings.cancel}
          confirmLabel={t.board.deleteColumn}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            void act(() => api.deleteColumn(column.id))
          }}
        />
      )}
    </div>
  )
}
