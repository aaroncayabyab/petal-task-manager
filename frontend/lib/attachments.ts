import type { Attachment } from "./api"

/** Which in-app viewer can show an attachment, or null if it can only be downloaded. */
export type ViewKind = "image" | "pdf" | "docx" | "text"

const IMAGE_EXT = [
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "avif",
  "bmp",
  "heic",
  "heif",
]
const TEXT_EXT = [
  "txt",
  "md",
  "markdown",
  "csv",
  "tsv",
  "json",
  "log",
  "yaml",
  "yml",
  "xml",
  "ini",
  "toml",
  "rtf",
  "py",
  "js",
  "ts",
  "tsx",
  "jsx",
  "css",
  "sh",
  "sql",
]
const DOCX_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

/** Text previews are read fully into memory, so keep them modest. */
export const MAX_TEXT_PREVIEW = 2 * 1024 * 1024

export const extension = (filename: string) =>
  filename.split(".").pop()?.toLowerCase() ?? ""

export function viewKind(
  a: Pick<Attachment, "filename" | "content_type">
): ViewKind | null {
  const ext = extension(a.filename)
  const type = a.content_type.toLowerCase()
  // SVG can carry script; it stays download-only (the server agrees).
  if (type === "image/svg+xml" || ext === "svg") return null
  if (type.startsWith("image/") || IMAGE_EXT.includes(ext)) return "image"
  if (type === "application/pdf" || ext === "pdf") return "pdf"
  if (type === DOCX_TYPE || ext === "docx") return "docx"
  if (ext === "html" || ext === "htm" || type === "text/html") return "text" // shown as source, never rendered
  if (
    type.startsWith("text/") ||
    type === "application/json" ||
    TEXT_EXT.includes(ext)
  )
    return "text"
  return null
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
