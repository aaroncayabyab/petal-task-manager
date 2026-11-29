"use client"

import { Archive, CalendarHeart, Paperclip, Upload, X } from "lucide-react"
import { useRef, useState } from "react"

import { useToast } from "@/components/toast"
import { AttachmentRow } from "@/components/board/attachment-row"
import { SectionLabel } from "@/components/board/section-label"
import { ConfirmButton } from "@/components/ui/confirm-button"
import { IconButton } from "@/components/ui/icon-button"
import { Subtasks } from "@/components/board/subtasks"
import { TaskNotes } from "@/components/board/task-notes"
import { TaskTags } from "@/components/board/task-tags"
import { TaskWindow } from "@/components/board/task-window"
import { AttachmentViewer } from "@/components/viewer/attachment-viewer"
import { api, type Column, type Tag, type Task } from "@/lib/api"
import { viewKind } from "@/lib/attachments"
import { act } from "@/lib/hooks"
import { useT } from "@/lib/i18n"

const MAX_BYTES = 25 * 1024 * 1024

export function TaskDialog({
  task,
  columns,
  tags,
  onClose,
}: {
  task: Task
  columns: Column[]
  /** Every tag on the board, to pick from. */
  tags: Tag[]
  onClose: () => void
}) {
  const toast = useToast()
  const t = useT()
  const [title, setTitle] = useState(task.title)
  const [due, setDue] = useState(task.due_date ?? "")
  // Notes being edited but not yet saved (null when not editing): saved on close too.
  const notesDraft = useRef<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const [viewing, setViewing] = useState<number | null>(null)
  const viewable = task.attachments.filter((a) => viewKind(a))

  // Everything except the notes saves as you go; the notes have their own Save.
  const saveTitle = () => {
    const next = title.trim()
    if (!next) return setTitle(task.title) // a task always keeps a title
    if (next !== task.title)
      void act(() => api.updateTask(task.id, { title: next }))
  }
  const saveDue = (value: string) => {
    setDue(value)
    if ((value || null) !== task.due_date)
      void act(() => api.updateTask(task.id, { due_date: value || null }))
  }
  const saveNotes = (description: string) =>
    act(() => api.updateTask(task.id, { description }))

  /** Close, keeping anything still being typed (the title, or notes left in edit mode). */
  const close = () => {
    saveTitle()
    const draft = notesDraft.current
    if (draft !== null && draft !== task.description) void saveNotes(draft)
    onClose()
  }

  const upload = async (files: File[]) => {
    const tooBig = files.filter((f) => f.size > MAX_BYTES)
    if (tooBig.length) toast({ message: t.task.tooBig(tooBig[0].name) })
    const ok = files.filter((f) => f.size <= MAX_BYTES)
    if (!ok.length) return
    setUploading(true)
    await act(() => api.uploadAttachments(task.id, ok))
    setUploading(false)
  }

  const column = columns.find((c) => c.id === task.column_id)

  return (
    <TaskWindow
      labelledBy="task-title"
      onClose={close}
      active={viewing === null}
      onDropFiles={(files) => void upload(files)}
      after={
        viewing !== null && (
          <AttachmentViewer
            attachments={viewable}
            startId={viewing}
            onClose={() => setViewing(null)}
          />
        )
      }
    >
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-[15px] font-semibold text-[var(--ink-2)]">
            {column?.name ?? t.task.task}
          </p>
          <input
            id="task-title"
            data-autofocus
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur()
            }}
            aria-label={t.task.title}
            className="w-full rounded-xl bg-transparent text-[28px] leading-tight font-semibold tracking-[-0.03em] outline-none focus-visible:outline-2 focus-visible:outline-[var(--ink)]"
          />
          <TaskTags task={task} tags={tags} />
        </div>
        <IconButton label={t.common.close} onClick={close}>
          <X size={20} strokeWidth={2.4} />
        </IconButton>
      </header>

      <label className="flex flex-col gap-2">
        <SectionLabel icon={CalendarHeart}>{t.task.dueDate}</SectionLabel>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={due}
            onChange={(e) => saveDue(e.target.value)}
            className="field h-12 px-4"
          />
          {due && (
            <button
              onClick={() => saveDue("")}
              className="btn-ghost h-10 rounded-full px-4 text-[15px] font-semibold"
            >
              {t.common.clear}
            </button>
          )}
        </div>
      </label>

      <TaskNotes
        value={task.description}
        onSave={saveNotes}
        onDraft={(draft) => (notesDraft.current = draft)}
      />

      <Subtasks task={task} />

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <SectionLabel icon={Paperclip}>{t.task.attachments}</SectionLabel>
          <button
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
            className="btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-semibold"
          >
            <Upload size={16} strokeWidth={2.4} />{" "}
            {uploading ? t.task.uploading : t.task.attach}
          </button>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              void upload(Array.from(e.target.files ?? []))
              e.target.value = ""
            }}
          />
        </div>
        {task.attachments.length === 0 ? (
          <p className="rounded-[20px] border-2 border-dashed border-[var(--hairline)] px-4 py-4 text-[15px] font-medium text-[var(--ink-2)]">
            {t.task.dropFiles}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {task.attachments.map((a) => (
              <AttachmentRow
                key={a.id}
                a={a}
                onView={() => setViewing(a.id)}
                onRemove={() => void act(() => api.deleteAttachment(a.id))}
              />
            ))}
          </ul>
        )}
      </section>

      <footer className="flex items-center justify-between gap-3 pt-2">
        <ConfirmButton
          label={t.task.deleteTask}
          confirmLabel={t.task.confirmDelete}
          className="h-12"
          onConfirm={async () => {
            await act(() => api.deleteTask(task.id))
            onClose() // nothing left to save
          }}
        />
        <div className="flex items-center gap-2">
          {column?.is_done && (
            <button
              onClick={async () => {
                close() // keeps a title or notes still being typed
                await act(() => api.archiveTask(task.id))
              }}
              className="btn-ghost inline-flex h-12 items-center gap-2 rounded-full px-4 text-[15px] font-semibold"
            >
              <Archive size={16} strokeWidth={2.4} /> {t.task.archiveNow}
            </button>
          )}
          <button
            onClick={close}
            className="btn-solid h-12 rounded-full px-7 text-[16px] font-semibold"
          >
            {t.common.done}
          </button>
        </div>
      </footer>
    </TaskWindow>
  )
}
