"use client"

import {
  Download,
  File,
  FileCode,
  FileText,
  FileType,
  Trash2,
} from "lucide-react"

import { IconButton } from "@/components/ui/icon-button"
import { attachmentUrl, type Attachment } from "@/lib/api"
import { formatSize, viewKind, type ViewKind } from "@/lib/attachments"
import { useT } from "@/lib/i18n"

const KIND_ICON: Record<ViewKind, typeof File> = {
  image: File,
  pdf: FileText,
  docx: FileType,
  text: FileCode,
}

/** One attached file: opens in the viewer (or downloads); removable when `onRemove` is set. */
export function AttachmentRow({
  a,
  onView,
  onRemove,
}: {
  a: Attachment
  onView: () => void
  onRemove?: () => void
}) {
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
      {onRemove && (
        <IconButton label={t.task.remove(a.filename)} onClick={onRemove}>
          <Trash2 size={16} strokeWidth={2.3} />
        </IconButton>
      )}
    </li>
  )
}
