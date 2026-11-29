/**
 * Colour helpers for the custom theme, tag and column colours. Colours are stored as
 * "#rrggbb"; the picker works in HSV, and themes read the colour in OKLCH (the space the
 * preset themes are written in) to decide how deep it is.
 */

/** "#abc" or "abcdef" → "#aabbcc"; null if it isn't a colour. */
export function normaliseHex(input: string): string | null {
  let v = input.trim().replace(/^#/, "")
  if (/^[0-9a-f]{3}$/i.test(v)) v = [...v].map((c) => c + c).join("")
  return /^[0-9a-f]{6}$/i.test(v) ? `#${v.toLowerCase()}` : null
}

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ]

const toHex = (rgb: number[]) =>
  "#" +
  rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")

export type Hsv = { h: number; s: number; v: number } // h 0–360, s and v 0–1

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = channels(hex)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
  }
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max }
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return toHex([f(5), f(3), f(1)])
}

/** Perceptual lightness (0–1), chroma and hue of a colour (OKLCH). */
export function hexToOklch(hex: string): { l: number; c: number; h: number } {
  const lin = channels(hex).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  )
  const [r, g, b] = lin
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
  const c = Math.hypot(A, B)
  return { l: L, c, h: c < 1e-4 ? 0 : (Math.atan2(B, A) * 180) / Math.PI + 360 }
}

const lightness = (hex: string) => hexToOklch(hex).l

/**
 * Deep colours (navy, plum, near-black…) give the page a dark background with a soft accent,
 * like the Navy and Black presets; lighter ones tint the usual pale wash.
 */
export const isDeepColor = (hex: string) => lightness(hex) < 0.5

/** Ink or white, whichever reads on top of `hex` (for a tick on a swatch). */
export const inkOn = (hex: string) =>
  lightness(hex) < 0.62 ? "#ffffff" : "#0b1220"
