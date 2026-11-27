"use client"

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import { restrictToVerticalAxis } from "@dnd-kit/modifiers"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { CircleCheckBig, GripVertical, Pencil, Trash2 } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { mutate } from "swr"

import { Pane } from "@/components/glass"
import { PageHeader } from "@/components/page-header"
import { PetalMark } from "@/components/petal-mark"
import { QuickAdd } from "@/components/quick-add"
import { Checkbox } from "@/components/ui/checkbox"
import { IconButton } from "@/components/ui/icon-button"
import { InlineEdit } from "@/components/ui/inline-edit"
import { useCompletion } from "@/lib/actions"
import { api, type Todo } from "@/lib/api"
import { act, useArchive, useTodos } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export default function TodoPage() {
  const { data: todos } = useTodos()
  const { data: archive } = useArchive()
  const { leaving, completeTodo } = useCompletion()
  const t = useT()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!todos || !over || active.id === over.id) return
    const from = todos.findIndex((t) => t.id === active.id)
    const to = todos.findIndex((t) => t.id === over.id)
    const next = arrayMove(todos, from, to)
    void mutate("/api/todos", next, { revalidate: false })
    void act(() => api.reorderTodos(next.map((t) => t.id)))
  }

  const finished = archive?.todos.length ?? 0

  return (
    <section className="mx-auto max-w-[1248px] px-6 pt-[124px] pb-16 lg:grid lg:grid-cols-12 lg:gap-x-6">
      <PageHeader
        className="lg:col-span-6"
        title={t.todo.title}
        lead={t.todo.lead}
      />
      <Pane
        as="article"
        aria-label={t.todo.list}
        reveal={60}
        tint={0.46}
        className="mt-8 flex flex-col p-7 lg:col-span-6 lg:col-start-1"
      >
        <QuickAdd
          placeholder={t.todo.placeholder}
          onAdd={(text) => act(() => api.addTodo(text))}
          autoFocus
        />

        <div className="mt-5">
          {todos?.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <PetalMark size={40} className="cute-sway" />
              <p className="text-[18px] font-semibold">{t.todo.emptyTitle}</p>
              <p className="text-[15px] font-medium text-[var(--ink-2)]">
                {t.todo.emptyBody}
              </p>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
              modifiers={[restrictToVerticalAxis]}
            >
              <SortableContext
                items={todos?.map((t) => t.id) ?? []}
                strategy={verticalListSortingStrategy}
              >
                <ul className="flex flex-col gap-1">
                  {todos?.map((t) => (
                    <TodoRow
                      key={t.id}
                      todo={t}
                      leaving={leaving.has(`todo-${t.id}`)}
                      onDone={() => completeTodo(t)}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}
        </div>

        <Link
          href="/completed/"
          className="btn-ghost mt-5 inline-flex h-11 items-center gap-2 self-start rounded-full px-4 text-[15px] font-semibold"
        >
          <CircleCheckBig size={17} strokeWidth={2.3} />
          {finished > 0 ? t.todo.seeFinished(finished) : t.todo.finished}
        </Link>
      </Pane>
    </section>
  )
}

function TodoRow({
  todo,
  leaving,
  onDone,
}: {
  todo: Todo
  leaving: boolean
  onDone: () => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: todo.id })
  const [editing, setEditing] = useState(false)
  const t = useT()

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group flex min-h-13 items-center gap-2 rounded-[18px] py-1.5 pr-1.5 pl-0.5 transition-colors",
        isDragging
          ? "surface z-10"
          : "hover:bg-[color-mix(in_srgb,var(--surface)_55%,transparent)]",
        leaving && "leaving"
      )}
    >
      <button
        {...attributes}
        {...listeners}
        aria-label={t.todo.reorder(todo.text)}
        className="grid h-9 w-6 shrink-0 cursor-grab touch-none place-items-center rounded-full text-[var(--ink-2)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing [@media(hover:none)]:opacity-100"
      >
        <GripVertical size={17} />
      </button>
      <Checkbox
        checked={leaving}
        onChange={onDone}
        label={t.home.markDone(todo.text)}
      />
      <InlineEdit
        value={todo.text}
        label={todo.text}
        editing={editing}
        onEditingChange={setEditing}
        onSave={(text) => void act(() => api.updateTodo(todo.id, { text }))}
        className="ml-1.5 flex-1 text-[17px] leading-snug font-medium"
      />
      <div className="flex shrink-0 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        <IconButton
          label={t.common.edit(todo.text)}
          onClick={() => setEditing(true)}
        >
          <Pencil size={16} strokeWidth={2.3} />
        </IconButton>
        <IconButton
          label={t.common.delete(todo.text)}
          onClick={() => void act(() => api.deleteTodo(todo.id))}
        >
          <Trash2 size={16} strokeWidth={2.3} />
        </IconButton>
      </div>
    </li>
  )
}
