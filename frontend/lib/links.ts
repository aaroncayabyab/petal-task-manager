/** Helpers for links typed into task notes (which are Markdown, written by the editor). */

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
