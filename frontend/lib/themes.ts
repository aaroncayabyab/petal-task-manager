import type { Settings } from "./api"
import { hexToOklch, isDeepColor } from "./color"

export type PresetTheme = "blush" | "sage" | "navy" | "black"

/**
 * The preset swatches. Add one as a [data-theme] block in globals.css (plus a wash if it's
 * dark), here, and a name in each lib/i18n file. Anything else is a custom colour.
 */
export const THEMES: { id: PresetTheme; swatch: string; dark?: boolean }[] = [
  { id: "blush", swatch: "oklch(0.82 0.085 10)" },
  { id: "sage", swatch: "oklch(0.82 0.07 150)" },
  { id: "navy", swatch: "oklch(0.3 0.07 262)", dark: true },
  { id: "black", swatch: "oklch(0.2 0.006 270)", dark: true },
]

/** Themes from before the colour picker, shown as the same colour picked by hand. */
const RETIRED: Record<string, string> = {
  lavender: "#c5b3ea",
  peach: "#f9bb92",
  plum: "#431f3c",
  forest: "#113623",
}

/** What the page looks like: one of the presets, or a custom "#rrggbb". */
export type Look =
  { kind: "preset"; theme: PresetTheme } | { kind: "custom"; color: string }

export function lookOf(s: Pick<Settings, "theme" | "accent_color">): Look {
  if (s.accent_color) return { kind: "custom", color: s.accent_color }
  const preset = THEMES.find((t) => t.id === s.theme)
  if (preset) return { kind: "preset", theme: preset.id }
  return { kind: "custom", color: RETIRED[s.theme] ?? "#f4a6b8" }
}

/** Dark themes give the page a deep background, with white text set straight on it. */
export function isDeep(look: Look) {
  return look.kind === "custom"
    ? isDeepColor(look.color)
    : !!THEMES.find((t) => t.id === look.theme)?.dark
}

/** The settings patch that selects `look` (a preset clears any custom colour). */
export const lookPatch = (look: Look): Partial<Settings> =>
  look.kind === "preset"
    ? { theme: look.theme, accent_color: null }
    : { accent_color: look.color }

export const THEME_STORAGE_KEY = "petal-theme"
export const THEME_VARS_STORAGE_KEY = "petal-theme-vars"
export const DIM_STORAGE_KEY = "petal-dim"

/** Mirror "Darken with the time of day" onto <html> (and remember it for the next launch). */
export function applyDim(on: boolean) {
  document.documentElement.dataset.dim = on ? "on" : "off"
  try {
    localStorage.setItem(DIM_STORAGE_KEY, on ? "on" : "off")
  } catch {}
}

const CUSTOM_VARS = ["--pick", "--wash-h", "--wash-c"]

/**
 * Show `look` on <html>. A custom colour sets --pick, which the [data-theme="custom"] blocks
 * in globals.css turn into the three accents, plus the wash hue and chroma when it's deep.
 */
export function applyTheme(look: Look) {
  const d = document.documentElement
  const vars: Record<string, string> = {}
  if (look.kind === "custom") {
    const { c, h } = hexToOklch(look.color)
    vars["--pick"] = look.color
    if (isDeepColor(look.color)) {
      vars["--wash-h"] = h.toFixed(1)
      vars["--wash-c"] = Math.min(c, 0.08).toFixed(3)
    }
  }
  const theme =
    look.kind === "preset"
      ? look.theme
      : isDeepColor(look.color)
        ? "custom-deep"
        : "custom"
  CUSTOM_VARS.forEach((k) => d.style.removeProperty(k))
  Object.entries(vars).forEach(([k, v]) => d.style.setProperty(k, v))
  d.dataset.theme = theme
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    localStorage.setItem(THEME_VARS_STORAGE_KEY, JSON.stringify(vars))
  } catch {}
}

/**
 * Runs before first paint so the accent, the time-of-day dimming and the page language never
 * flash. Keep the language map in sync with LOCALES in lib/i18n, and the hours in sync with
 * timeOfDay() in lib/time.
 */
export const themeBootScript = `try{var d=document.documentElement,t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t)d.dataset.theme=t;var v=JSON.parse(localStorage.getItem("${THEME_VARS_STORAGE_KEY}")||"{}");for(var k in v)d.style.setProperty(k,v[k]);d.dataset.dim=localStorage.getItem("${DIM_STORAGE_KEY}")||"on";var h=new Date().getHours();d.dataset.tod=h>=5&&h<12?"morning":h>=12&&h<17?"afternoon":h>=17&&h<21?"evening":"night";var l=localStorage.getItem("petal-language"),m={en:"en-US",es:"es-ES",ko:"ko-KR",tl:"fil-PH",it:"it-IT",pt:"pt-BR",zh:"zh-CN"};if(l&&m[l])d.lang=m[l]}catch(e){}`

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
