"use client"

/**
 * Full-size in-app viewer for task attachments: images, PDFs, Word (.docx) and text.
 * Arrow keys step through the task's other viewable attachments.
 */

import { ChevronLeft, ChevronRight, Download, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { Pane } from "@/components/glass"
import { IconButton } from "@/components/ui/icon-button"
import { Portal } from "@/components/ui/portal"
import { attachmentUrl, type Attachment } from "@/lib/api"
import { formatSize, MAX_TEXT_PREVIEW, viewKind } from "@/lib/attachments"
import { useT } from "@/lib/i18n"
import { useModal } from "@/lib/use-dismiss"
import { cn } from "@/lib/utils"

export function AttachmentViewer({
  attachments,
  startId,
  onClose,
}: {
  /** The viewable attachments of one task, in display order. */
  attachments: Attachment[]
  startId: number
  onClose: () => void
}) {
  const t = useT()
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      attachments.findIndex((a) => a.id === startId)
    )
  )
  const panel = useRef<HTMLDivElement>(null)
  useModal(panel, onClose)

  const current = attachments[index]
  const many = attachments.length > 1
  const step = (d: number) =>
    setIndex((i) => (i + d + attachments.length) % attachments.length)

  if (!current) return null
  const kind = viewKind(current)

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[60] grid place-items-center p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="viewer-title"
      >
        <button
          aria-hidden="true"
          tabIndex={-1}
          className="absolute inset-0 cursor-default bg-[rgb(7_10_18/0.55)]"
          onClick={onClose}
        />
        <Pane
          ref={panel}
          near
          reveal={0}
          tint={0.7}
          radius={32}
          onKeyDown={(e: React.KeyboardEvent) => {
            if (
              !many ||
              (e.target as HTMLElement).closest("input, textarea, iframe")
            )
              return
            if (e.key === "ArrowRight") step(1)
            if (e.key === "ArrowLeft") step(-1)
          }}
          className="flex h-[calc(100svh-40px)] w-[min(1100px,100%)] flex-col gap-4 p-4 pt-3"
        >
          <header className="flex items-center gap-2 pl-3">
            <div className="min-w-0 flex-1">
              <h2
                id="viewer-title"
                className="truncate text-[18px] font-semibold"
              >
                {current.filename}
              </h2>
              <p className="text-[15px] font-medium text-[var(--ink-2)]">
                {formatSize(current.size)}
                {many &&
                  ` · ${t.viewer.position(index + 1, attachments.length)}`}
              </p>
            </div>
            {many && (
              <>
                <IconButton label={t.viewer.previous} onClick={() => step(-1)}>
                  <ChevronLeft size={20} strokeWidth={2.4} />
                </IconButton>
                <IconButton label={t.viewer.next} onClick={() => step(1)}>
                  <ChevronRight size={20} strokeWidth={2.4} />
                </IconButton>
              </>
            )}
            <a
              href={attachmentUrl(current.id)}
              download={current.filename}
              className="btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-semibold"
            >
              <Download size={16} strokeWidth={2.4} /> {t.common.download}
            </a>
            <IconButton label={t.viewer.close} onClick={onClose}>
              <X size={20} strokeWidth={2.4} />
            </IconButton>
          </header>

          <div className="surface relative min-h-0 flex-1 overflow-hidden rounded-[22px]">
            {kind === "image" && <ImageView key={current.id} a={current} />}
            {kind === "pdf" && <PdfView key={current.id} a={current} />}
            {kind === "docx" && <DocxView key={current.id} a={current} />}
            {kind === "text" && <TextView key={current.id} a={current} />}
            {!kind && <Message>{t.viewer.cantPreview}</Message>}
          </div>
        </Pane>
      </div>
    </Portal>
  )
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid h-full place-items-center p-8 text-center text-[16px] font-medium text-[var(--ink-2)]">
      {children}
    </div>
  )
}

/** Fit to the frame; click to see actual size (then scroll around). */
function ImageView({ a }: { a: Attachment }) {
  const [actual, setActual] = useState(false)
  const [failed, setFailed] = useState(false)
  const t = useT()
  if (failed) return <Message>{t.viewer.badImage}</Message>
  return (
    <div
      className={cn(
        "h-full bg-[rgb(7_10_18/0.04)]",
        actual ? "overflow-auto" : "grid place-items-center p-4"
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- user upload served by our API */}
      <img
        src={attachmentUrl(a.id)}
        alt={a.filename}
        onError={() => setFailed(true)}
        onClick={() => setActual((v) => !v)}
        className={cn(
          "rounded-xl",
          actual
            ? "max-w-none cursor-zoom-out"
            : "max-h-full max-w-full cursor-zoom-in object-contain"
        )}
      />
    </div>
  )
}

/** The engine's own PDF viewer (WebKit in the app, Chrome/Safari in the browser). */
function PdfView({ a }: { a: Attachment }) {
  return (
    <iframe
      title={a.filename}
      src={attachmentUrl(a.id)}
      className="h-full w-full border-0 bg-white"
    />
  )
}

type Loaded<T> =
  | { state: "loading" }
  | { state: "ready"; value: T }
  | { state: "error"; status: number | null }

/** Fetch an attachment and transform it; aborts if the viewer moves on. */
function useAttachment<T>(
  a: Attachment,
  read: (res: Response) => Promise<T>
): Loaded<T> {
  const [result, setResult] = useState<Loaded<T>>({ state: "loading" })
  const reader = useRef(read)
  useEffect(() => {
    const ctrl = new AbortController()
    fetch(attachmentUrl(a.id), { signal: ctrl.signal })
      .then((res) => {
        if (!res.ok) throw new LoadError(res.status)
        return reader.current(res)
      })
      .then((value) => setResult({ state: "ready", value }))
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted)
          setResult({
            state: "error",
            status: e instanceof LoadError ? e.status : null,
          })
      })
    return () => ctrl.abort()
  }, [a.id])
  return result
}

class LoadError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`)
  }
}

function TextView({ a }: { a: Attachment }) {
  const t = useT()
  if (a.size > MAX_TEXT_PREVIEW) return <Message>{t.viewer.tooLarge}</Message>
  return <TextBody a={a} />
}

function TextBody({ a }: { a: Attachment }) {
  const t = useT()
  const text = useAttachment(a, (res) => res.text())
  if (text.state === "loading") return <Message>{t.viewer.opening}</Message>
  if (text.state === "error")
    return (
      <Message>
        {text.status ? t.viewer.loadFailed(text.status) : t.viewer.cantPreview}
      </Message>
    )
  return (
    <pre className="h-full overflow-auto p-6 font-mono text-[15px] leading-relaxed font-medium break-words whitespace-pre-wrap">
      {text.value || t.viewer.emptyFile}
    </pre>
  )
}

/** Word documents are converted to HTML in the browser, then sanitized before display. */
function DocxView({ a }: { a: Attachment }) {
  const t = useT()
  const html = useAttachment(a, async (res) => {
    const [buffer, { default: mammoth }, { default: DOMPurify }] =
      await Promise.all([
        res.arrayBuffer(),
        import("mammoth"),
        import("dompurify"),
      ])
    const { value } = await mammoth.convertToHtml({ arrayBuffer: buffer })
    return DOMPurify.sanitize(value, {
      ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|data:image\/|#)/i,
    })
  })
  if (html.state === "loading") return <Message>{t.viewer.openingDoc}</Message>
  if (html.state === "error") return <Message>{t.viewer.badDoc}</Message>
  if (!html.value.trim()) return <Message>{t.viewer.emptyDoc}</Message>
  return (
    <div className="h-full overflow-auto bg-[rgb(7_10_18/0.04)] p-6">
      <article
        className="docx mx-auto max-w-[760px] rounded-xl bg-white px-14 py-12 text-[#1a1f2e] shadow-[0_8px_30px_-12px_rgb(0_0_0/0.3)]"
        dangerouslySetInnerHTML={{ __html: html.value }}
      />
    </div>
  )
}
