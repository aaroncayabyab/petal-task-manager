"use client"

import { useSyncExternalStore } from "react"

import type { Language } from "../api"
import { useSettings } from "../hooks"
import {
  applyTheme,
  THEME_STORAGE_KEY,
  THEME_VARS_STORAGE_KEY,
} from "../themes"
import { en, type Messages } from "./en"
import { es } from "./es"
import { it } from "./it"
import { ko } from "./ko"
import { pt } from "./pt"
import { tl } from "./tl"
import { zh } from "./zh"

export type { Messages }

export const MESSAGES: Record<Language, Messages> = {
  en,
  es,
  ko,
  tl,
  it,
  pt,
  zh,
}

/** BCP 47 locales for Intl date formatting (Tagalog formats as Filipino). */
export const LOCALES: Record<Language, string> = {
  en: "en-US",
  es: "es-ES",
  ko: "ko-KR",
  tl: "fil-PH",
  it: "it-IT",
  pt: "pt-BR",
  zh: "zh-CN",
}

const STORAGE_KEY = "petal-language"
const isLanguage = (v: unknown): v is Language =>
  typeof v === "string" && v in MESSAGES

/** Remember the interface language so the next launch paints in it before settings load. */
export function rememberLanguage(lang: Language) {
  document.documentElement.lang = LOCALES[lang]
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {}
}

/** Forget locally cached language/theme (after Settings → Reset). */
export function forgetLocalPreferences() {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(THEME_STORAGE_KEY)
    localStorage.removeItem(THEME_VARS_STORAGE_KEY)
  } catch {}
  applyTheme({ kind: "preset", theme: "blush" })
}

/** Best match for the system's preferred languages, else English. */
export function systemLanguage(): Language {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = tag.toLowerCase().split("-")[0]
    if (base === "fil") return "tl"
    if (isLanguage(base)) return base
  }
  return "en"
}

const noSubscribe = () => () => {}

/** The interface language and its strings. English during prerender; cached value until settings arrive. */
export function useI18n(): { lang: Language; t: Messages; locale: string } {
  const { data } = useSettings()
  const cached = useSyncExternalStore(
    noSubscribe,
    () => {
      try {
        return localStorage.getItem(STORAGE_KEY)
      } catch {
        return null
      }
    },
    () => null
  )
  const lang: Language =
    data?.ui_language ?? (isLanguage(cached) ? cached : "en")
  return { lang, t: MESSAGES[lang], locale: LOCALES[lang] }
}

export const useT = () => useI18n().t
