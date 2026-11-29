"use client"

import { useEffect, useRef, useState } from "react"

import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

/**
 * Text that becomes an input on click. Enter or blur saves, Escape cancels. `readOnly`
 * shows it as plain text.
 */
export function InlineEdit({
  value,
  onSave,
  className,
  label,
  editing: editingProp,
  onEditingChange,
  readOnly,
}: {
  value: string
  onSave: (next: string) => void
  className?: string
  label: string
  /** Control editing from outside (e.g. a pencil button). */
  editing?: boolean
  onEditingChange?: (editing: boolean) => void
  readOnly?: boolean
}) {
  const [editingState, setEditingState] = useState(false)
  const editing = editingProp ?? editingState
  const setEditing = onEditingChange ?? setEditingState
  const t = useT()

  if (readOnly) return <span className={cn("min-w-0", className)}>{value}</span>
  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={t.common.edit(label)}
        className={cn("min-w-0 cursor-text text-left", className)}
      >
        {value}
      </button>
    )
  }

  return (
    <EditInput
      initial={value}
      label={label}
      className={className}
      onDone={(next) => {
        setEditing(false)
        if (next !== null && next !== value) onSave(next)
      }}
    />
  )
}

/** Mounted fresh for each edit, so the draft always starts from the current value. */
function EditInput({
  initial,
  label,
  className,
  onDone,
}: {
  initial: string
  label: string
  className?: string
  onDone: (next: string | null) => void
}) {
  const [draft, setDraft] = useState(initial)
  const ref = useRef<HTMLInputElement>(null)
  const finished = useRef(false) // Enter/Escape unmount us, which can also fire blur
  useEffect(() => ref.current?.select(), [])

  const finish = (next: string | null) => {
    if (finished.current) return
    finished.current = true
    onDone(next)
  }
  const commit = () => finish(draft.trim() || null)

  return (
    <input
      ref={ref}
      value={draft}
      aria-label={label}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit()
        if (e.key === "Escape") finish(null)
      }}
      className={cn(
        "surface min-w-0 rounded-xl px-2 py-1 outline-2 outline-[var(--ink)]",
        className
      )}
    />
  )
}
