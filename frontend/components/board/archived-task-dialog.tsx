"use client"

import { Archive, CalendarHeart, Paperclip, RotateCcw, X } from "lucide-react"
import { useState } from "react"

import { AttachmentRow } from "@/components/board/attachment-row"
import { SectionLabel } from "@/components/board/section-label"
import { Subtasks } from "@/components/board/subtasks"
import { TagChip } from "@/components/board/tag-chip"
import { TaskNotes } from "@/components/board/task-notes"
import { TaskWindow } from "@/components/board/task-window"
import { ConfirmButton } from "@/components/ui/confirm-button"
import { IconButton } from "@/components/ui/icon-button"
import { AttachmentViewer } from "@/components/viewer/attachment-viewer"
import type { Task } from "@/lib/api"
import { viewKind } from "@/lib/attachments"
import { useI18n } from "@/lib/i18n"
import { longToday, parseISODate, relativeDay } from "@/lib/time"

/**
 * An archived task, read-only: its notes, subtasks, tags and attachments as they were when
 * it was archived. Restore brings it back to the board to change it.
 */
export function ArchivedTaskDialog({
  task,
  onRestore,
  onDelete,
  onClose,
}: {
  task: Task
  onRestore: () => void
  onDelete: () => void
  onClose: () => void
}) {
  const { t, locale } = useI18n()
  const [viewing, setViewing] = useState<number | null>(null)
  const viewable = task.attachments.filter((a) => viewKind(a))

  return (
    <TaskWindow
      labelledBy="archived-title"
      onClose={onClose}
      active={viewing === null}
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
          <p className="mb-1 flex items-center gap-1.5 text-[15px] font-semibold text-[var(--ink-2)]">
            <Archive size={15} strokeWidth={2.4} />
            {task.archived_at &&
              t.archive.archivedOn(
                relativeDay(task.archived_at, t.dates, locale)
              )}
          </p>
          <h2
            id="archived-title"
            className="text-[28px] leading-tight font-semibold tracking-[-0.03em] break-words"
          >
            {task.title}
          </h2>
          {/* Under the title, as in an open board task. */}
          {task.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {task.tags.map((tag) => (
                <TagChip key={tag.id} tag={tag} />
              ))}
            </div>
          )}
        </div>
        <IconButton label={t.common.close} onClick={onClose}>
          <X size={20} strokeWidth={2.4} />
        </IconButton>
      </header>

      <p className="surface rounded-[20px] px-4 py-3 text-[15px] font-medium text-[var(--ink-2)]">
        {t.archive.readOnly}
      </p>

      {task.due_date && (
        <div className="flex flex-col gap-2">
          <SectionLabel icon={CalendarHeart}>{t.task.dueDate}</SectionLabel>
          <p className="text-[16px] font-medium">
            {longToday(parseISODate(task.due_date), locale)}
          </p>
        </div>
      )}

      {task.description.trim() && (
        <TaskNotes value={task.description} readOnly />
      )}

      <Subtasks task={task} readOnly />

      {task.attachments.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionLabel icon={Paperclip}>{t.task.attachments}</SectionLabel>
          <ul className="flex flex-col gap-2">
            {task.attachments.map((a) => (
              <AttachmentRow key={a.id} a={a} onView={() => setViewing(a.id)} />
            ))}
          </ul>
        </section>
      )}

      <footer className="flex items-center justify-between gap-3 pt-2">
        <ConfirmButton
          label={t.archive.deleteButton}
          confirmLabel={t.task.confirmDelete}
          className="h-12"
          onConfirm={onDelete}
        />
        <ConfirmButton
          data-autofocus
          solid
          icon={RotateCcw}
          label={t.archive.restoreButton}
          confirmLabel={t.archive.confirmRestore}
          className="h-12"
          onConfirm={onRestore}
        />
      </footer>
    </TaskWindow>
  )
}
