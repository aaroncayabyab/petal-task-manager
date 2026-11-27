/**
 * Task notes are Markdown (written by the editor in the task dialog). Helpers for reading
 * them elsewhere and for checking typed link addresses.
 */

/** The notes as plain reading text for previews (board cards): no Markdown symbols. */
export function plainNotes(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1") // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links → their titles
    .replace(/<((?:https?:\/\/|mailto:)[^>]+)>/g, "$1") // <autolinks>
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, "") // headings
    .replace(/^[ \t]*>[ \t]?/gm, "") // quotes
    .replace(/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+/gm, "") // checklist items
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/gm, "") // bullets and numbers
    .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, "$2") // bold
    .replace(/(?<![\w*])\*(?=\S)(.+?)(?<=\S)\*(?!\*)/g, "$1") // italic *
    .replace(/(?<!\w)_(?=\S)(.+?)(?<=\S)_(?!\w)/g, "$1") // italic _
    .replace(/~~(.+?)~~/g, "$1") // strikethrough
    .replace(/`([^`]+)`/g, "$1") // code
    .replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, "$1") // escapes
    .replace(/\n{2,}/g, "\n")
    .trim()
}

/** A usable address from what was typed ("example.com" → "https://example.com"), or null. */
export function normaliseUrl(input: string): string | null {
  const raw = input.trim()
  if (!raw || /\s/.test(raw)) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`
  try {
    const u = new URL(withScheme)
    if (u.protocol === "mailto:") return u.href
    if (
      (u.protocol === "http:" || u.protocol === "https:") &&
      u.hostname.includes(".")
    )
      return u.href
  } catch {}
  return null
}
