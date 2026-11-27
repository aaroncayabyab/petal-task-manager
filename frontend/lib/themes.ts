import type { Theme } from "./api"

/**
 * Add a theme here, as a [data-theme] block in globals.css (plus a wash if it's dark), and a
 * name in each lib/i18n file. Dark themes have a deep background and white text on it.
 */
export const THEMES: { id: Theme; swatch: string; dark?: boolean }[] = [
  { id: "blush", swatch: "oklch(0.82 0.085 10)" },
  { id: "lavender", swatch: "oklch(0.8 0.08 300)" },
  { id: "sage", swatch: "oklch(0.82 0.07 150)" },
  { id: "peach", swatch: "oklch(0.84 0.09 55)" },
  { id: "navy", swatch: "oklch(0.3 0.07 262)", dark: true },
  { id: "black", swatch: "oklch(0.2 0.006 270)", dark: true },
  { id: "plum", swatch: "oklch(0.3 0.07 335)", dark: true },
  { id: "forest", swatch: "oklch(0.3 0.055 158)", dark: true },
]

export const isDarkTheme = (theme: Theme | undefined) =>
  !!THEMES.find((t) => t.id === theme)?.dark

export const THEME_STORAGE_KEY = "petal-theme"
export const DIM_STORAGE_KEY = "petal-dim"

/** Mirror "Darken with the time of day" onto <html> (and remember it for the next launch). */
export function applyDim(on: boolean) {
  document.documentElement.dataset.dim = on ? "on" : "off"
  try {
    localStorage.setItem(DIM_STORAGE_KEY, on ? "on" : "off")
  } catch {}
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {}
}

/**
 * Runs before first paint so the accent, the time-of-day dimming and the page language never
 * flash. Keep the language map in sync with LOCALES in lib/i18n, and the hours in sync with
 * timeOfDay() in lib/time.
 */
export const themeBootScript = `try{var d=document.documentElement,t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t)d.dataset.theme=t;d.dataset.dim=localStorage.getItem("${DIM_STORAGE_KEY}")||"on";var h=new Date().getHours();d.dataset.tod=h>=5&&h<12?"morning":h>=12&&h<17?"afternoon":h>=17&&h<21?"evening":"night";var l=localStorage.getItem("petal-language"),m={en:"en-US",es:"es-ES",ko:"ko-KR",tl:"fil-PH",it:"it-IT",pt:"pt-BR",zh:"zh-CN"};if(l&&m[l])d.lang=m[l]}catch(e){}`

/**
 * Switch Light/Dark/System as one coordinated change. Everything that depends on the mode
 * (the html class, the backdrop, every pane's glass and text) updates in a single commit
 * inside a View Transition, so the browser crossfades the whole page from the old look to
 * the new one; nothing can be caught half-switched. Without View Transitions (older
 * WebKit), the same commit simply happens in one frame.
 */
export function switchMode(apply: () => void) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  if (!doc.startViewTransition || reduced) return apply()
  doc.startViewTransition(apply)
}
