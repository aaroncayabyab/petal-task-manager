"use client"

import {
  CalendarHeart,
  Download,
  File,
  FileCode,
  FileText,
  FileType,
  Paperclip,
  Trash2,
  Upload,
  X,
} from "lucide-react"
import { useRef, useState } from "react"

import { Pane } from "@/components/glass"
import { useToast } from "@/components/toast"
import { IconButton } from "@/components/ui/icon-button"
import { Portal } from "@/components/ui/portal"
import { Subtasks } from "@/components/board/subtasks"
import { TaskNotes } from "@/components/board/task-notes"
import { AttachmentViewer } from "@/components/viewer/attachment-viewer"
import {
  api,
  attachmentUrl,
  type Attachment,
  type Column,
  type Task,
} from "@/lib/api"
import { formatSize, viewKind, type ViewKind } from "@/lib/attachments"
import { act } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { useModal } from "@/lib/use-dismiss"
import { cn } from "@/lib/utils"

const MAX_BYTES = 25 * 1024 * 1024

export function TaskDialog({
  task,
  columns,
  onClose,
}: {
  task: Task
  columns: Column[]
  onClose: () => void
}) {
  const toast = useToast()
  const t = useT()
  const [title, setTitle] = useState(task.title)
  const [due, setDue] = useState(task.due_date ?? "")
  // Notes being edited but not yet saved (null when not editing): saved on close too.
  const notesDraft = useRef<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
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

  const panel = useRef<HTMLDivElement>(null)
  useModal(panel, close, viewing === null)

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
    <Portal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-title"
      >
        <button
          aria-hidden="true"
          tabIndex={-1}
          className="absolute inset-0 cursor-default bg-[rgb(7_10_18/0.28)]"
          onClick={close}
        />
        <Pane
          ref={panel}
          near
          reveal={0}
          tint={0.66}
          radius={36}
          className={cn(
            "flex max-h-[calc(100svh-40px)] w-[min(620px,100%)] flex-col overflow-hidden",
            dragOver &&
              "outline-3 outline-offset-[-10px] outline-[var(--ink)] outline-dashed"
          )}
          onDragOver={(e: React.DragEvent) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e: React.DragEvent) => {
            e.preventDefault()
            setDragOver(false)
            void upload(Array.from(e.dataTransfer.files))
          }}
        >
          {/* Scroll inside the pane so its rim and sheen stay on its edges. */}
          <div className="pane-scroll flex min-h-0 flex-col gap-6 overflow-y-auto p-8">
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
              </div>
              <IconButton label={t.common.close} onClick={close}>
                <X size={20} strokeWidth={2.4} />
              </IconButton>
            </header>

            <label className="flex flex-col gap-2">
              <span className="flex items-center gap-2 text-[15px] font-semibold">
                <CalendarHeart size={16} strokeWidth={2.4} /> {t.task.dueDate}
              </span>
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
                <span className="flex items-center gap-2 text-[15px] font-semibold">
                  <Paperclip size={16} strokeWidth={2.4} /> {t.task.attachments}
                </span>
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
                    />
                  ))}
                </ul>
              )}
            </section>

            <footer className="flex items-center justify-between gap-3 pt-2">
              <button
                onClick={async () => {
                  if (!confirmDelete) return setConfirmDelete(true)
                  await act(() => api.deleteTask(task.id))
                  onClose() // nothing left to save
                }}
                onBlur={() => setConfirmDelete(false)}
                className={cn(
                  "inline-flex h-12 items-center gap-2 rounded-full px-4 text-[15px] font-semibold transition-colors",
                  confirmDelete
                    ? "bg-accent-deep text-on-accent-deep"
                    : "btn-ghost text-accent-deep"
                )}
              >
                <Trash2 size={16} strokeWidth={2.4} />
                {confirmDelete ? t.task.confirmDelete : t.task.deleteTask}
              </button>
              <button
                onClick={close}
                className="btn-solid h-12 rounded-full px-7 text-[16px] font-semibold"
              >
                {t.common.done}
              </button>
            </footer>
          </div>
        </Pane>
        {viewing !== null && (
          <AttachmentViewer
            attachments={viewable}
            startId={viewing}
            onClose={() => setViewing(null)}
          />
        )}
      </div>
    </Portal>
  )
}

const KIND_ICON: Record<ViewKind, typeof File> = {
  image: File,
  pdf: FileText,
  docx: FileType,
  text: FileCode,
}

function AttachmentRow({ a, onView }: { a: Attachment; onView: () => void }) {
  const t = useT()
  const kind = viewKind(a)
  const Icon = kind ? KIND_ICON[kind] : File
  return (
    <li className="surface flex h-14 items-center gap-3 rounded-[18px] pr-1.5 pl-2">
      {kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element -- user upload served by our API
        <img
          src={attachmentUrl(a.id)}
          alt=""
          className="size-10 shrink-0 rounded-[12px] object-cover"
        />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_srgb,var(--ink)_7%,transparent)]">
          <Icon size={18} strokeWidth={2.2} />
        </span>
      )}
      {kind ? (
        <button
          type="button"
          onClick={onView}
          title={t.task.view(a.filename)}
          className="min-w-0 flex-1 truncate text-left text-[15px] font-semibold hover:underline"
        >
          {a.filename}
        </button>
      ) : (
        <a
          href={attachmentUrl(a.id)}
          download={a.filename}
          title={t.common.downloadFile(a.filename)}
          className="min-w-0 flex-1 truncate text-[15px] font-semibold hover:underline"
        >
          {a.filename}
        </a>
      )}
      <span className="text-[15px] font-medium text-[var(--ink-2)]">
        {formatSize(a.size)}
      </span>
      <a
        href={attachmentUrl(a.id)}
        download={a.filename}
        aria-label={t.common.downloadFile(a.filename)}
        title={t.common.downloadFile(a.filename)}
        className="btn-ghost grid size-9 place-items-center rounded-full"
      >
        <Download size={16} strokeWidth={2.3} />
      </a>
      <IconButton
        label={t.task.remove(a.filename)}
        onClick={() => void act(() => api.deleteAttachment(a.id))}
      >
        <Trash2 size={16} strokeWidth={2.3} />
      </IconButton>
    </li>
  )
}
