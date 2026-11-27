"use client"

/**
 * The one-off welcome: full page, centred, in three steps (language → theme → name).
 * Language comes first so the rest of the welcome is already in it.
 * Shown until it's completed or skipped, and again after Settings → Reset.
 */

import { ArrowLeft, ArrowRight, Check } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { mutate } from "swr"

import {
  API_BASE,
  api,
  type Board,
  type Language,
  type Settings,
  type Theme,
} from "@/lib/api"
import { LANGUAGES } from "@/lib/greetings"
import { act } from "@/lib/hooks"
import { LOCALES, MESSAGES, rememberLanguage, systemLanguage } from "@/lib/i18n"
import { applyTheme, THEMES } from "@/lib/themes"
import { cn } from "@/lib/utils"
import { Pane } from "./glass"
import { LanguagePicker } from "./language-picker"
import { PetalMark } from "./petal-mark"
import { useSceneTone } from "./scene/use-grade"

const STEPS = ["language", "theme", "name"] as const

export function Welcome({ settings }: { settings: Settings }) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState("")
  const [lang, setLang] = useState<Language>(() => systemLanguage())
  const [theme, setTheme] = useState<Theme>(settings.theme)
  const body = useRef<HTMLDivElement>(null)
  const tone = useSceneTone()
  const t = MESSAGES[lang]
  const last = step === STEPS.length - 1

  useEffect(() => {
    document.documentElement.lang = LOCALES[lang]
  }, [lang])
  // Live preview: show the theme, and put it in the (local) settings cache so everything that
  // reads the theme (text on the backdrop, glass polarity) follows the preview, e.g. white
  // text on Navy. Nothing is saved until the welcome is finished.
  useEffect(() => {
    applyTheme(theme)
    void mutate("/api/settings", (s?: Settings) => (s ? { ...s, theme } : s), {
      revalidate: false,
    })
  }, [theme])

  // Each step starts with its first control focused (the field, or the selected choice).
  useEffect(() => {
    const el = body.current?.querySelector<HTMLElement>(
      'input, [aria-checked="true"], button'
    )
    el?.focus()
  }, [step])

  const finish = (patch: Partial<Settings>) => {
    // The greeting starts in the chosen language if daily rotation is turned off later.
    const full = {
      ...patch,
      ui_language: lang,
      greeting_language: lang,
      onboarded: true,
    }
    rememberLanguage(lang)
    void mutate(
      "/api/settings",
      { ...settings, ...full },
      { revalidate: false }
    )
    void act(() => api.updateSettings(full))
    void localizeStarterColumns(lang)
  }

  const next = () => {
    // The name is optional: left blank, Petal keeps its default ("lovely").
    if (last) finish({ theme, ...(name.trim() && { name: name.trim() }) })
    else setStep((s) => s + 1)
  }

  return (
    <main
      aria-labelledby="welcome-title"
      className="relative z-10 grid min-h-svh place-items-center overflow-y-auto px-6 py-12"
    >
      <div className="flex w-full max-w-[560px] flex-col items-center gap-8">
        <header
          className={cn(
            "scrim flex flex-col items-center text-center",
            tone === "night" ? "on-night" : "on-day"
          )}
        >
          <PetalMark size={52} />
          <h1 id="welcome-title" className="sr-only">
            {t.welcome.title}
          </h1>
          <CyclingHello />
          <p className="mt-4 text-[20px] leading-[1.35] font-semibold text-[var(--ink-2)]">
            {t.welcome.intro}
          </p>
        </header>

        <Pane
          as="section"
          aria-label={t.welcome.title}
          reveal={80}
          tint={0.58}
          className="w-full p-8"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              next()
            }}
            className="flex flex-col gap-6"
          >
            <div className="flex items-center justify-between">
              <p className="text-[15px] font-semibold text-[var(--ink-2)]">
                {t.welcome.step(step + 1, STEPS.length)}
              </p>
              <div className="flex gap-1.5" aria-hidden="true">
                {STEPS.map((s, i) => (
                  <span
                    key={s}
                    className={cn(
                      "h-2 rounded-full transition-all duration-300",
                      i === step
                        ? "w-6 bg-accent-deep"
                        : i < step
                          ? "w-2 bg-accent"
                          : "w-2 bg-[var(--hairline)]"
                    )}
                  />
                ))}
              </div>
            </div>

            <div
              ref={body}
              key={step}
              className="animate-in duration-300 fade-in slide-in-from-right-2"
            >
              {STEPS[step] === "name" && (
                <div className="flex flex-col gap-3">
                  <label
                    htmlFor="welcome-name"
                    className="text-[22px] font-semibold tracking-[-0.02em]"
                  >
                    {t.welcome.askName}
                  </label>
                  <input
                    id="welcome-name"
                    value={name}
                    maxLength={60}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.welcome.namePlaceholder}
                    autoComplete="given-name"
                    className="field h-14 rounded-full px-6 text-[18px]"
                  />
                </div>
              )}
              {STEPS[step] === "language" && (
                <div className="flex flex-col gap-3">
                  <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
                    {t.welcome.language}
                  </h2>
                  <LanguagePicker
                    value={lang}
                    onChange={setLang}
                    label={t.welcome.language}
                  />
                </div>
              )}
              {STEPS[step] === "theme" && (
                <div className="flex flex-col gap-3">
                  <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
                    {t.welcome.theme}
                  </h2>
                  <div
                    role="radiogroup"
                    aria-label={t.welcome.theme}
                    className="grid grid-cols-2 gap-2.5"
                  >
                    {THEMES.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        role="radio"
                        aria-checked={theme === th.id}
                        onClick={() => setTheme(th.id)}
                        className={cn(
                          "surface flex h-16 items-center gap-3 rounded-[22px] px-4 text-left text-[16px] font-semibold transition-transform duration-200 hover:-translate-y-px",
                          theme === th.id && "ring-2 ring-[var(--ink)]"
                        )}
                      >
                        <span
                          className="grid size-9 shrink-0 place-items-center rounded-full"
                          style={{ background: th.swatch }}
                        >
                          {theme === th.id && (
                            <Check
                              size={17}
                              strokeWidth={3}
                              className={th.dark ? "text-white" : "text-ink"}
                            />
                          )}
                        </span>
                        {t.settings.themes[th.id]}
                      </button>
                    ))}
                  </div>
                  <p className="text-[15px] font-medium text-[var(--ink-2)]">
                    {t.welcome.themeHint}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="btn-ghost inline-flex h-14 items-center gap-2 rounded-full px-5 text-[16px] font-semibold"
                >
                  <ArrowLeft size={18} strokeWidth={2.6} /> {t.welcome.back}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => finish({})}
                  className="btn-ghost h-14 rounded-full px-5 text-[15px] font-semibold"
                >
                  {t.welcome.skip}
                </button>
              )}
              <button
                type="submit"
                className="btn-solid ml-auto inline-flex h-14 items-center justify-center gap-2 rounded-full px-8 text-[18px] font-semibold disabled:opacity-50"
              >
                {last ? t.welcome.begin : t.welcome.next}{" "}
                <ArrowRight size={18} strokeWidth={2.6} />
              </button>
            </div>
          </form>
        </Pane>

        <p
          className={cn(
            "max-w-[44ch] text-center text-[15px] font-medium",
            tone === "night" ? "on-night" : "on-day"
          )}
        >
          <span className="text-[var(--ink-2)]">{t.welcome.note}</span>
        </p>
      </div>
    </main>
  )
}

/** Rename the three starter columns into the chosen language, unless they were already changed. */
async function localizeStarterColumns(lang: Language) {
  if (lang === "en") return
  const board = await fetch(API_BASE + "/api/board").then(
    (r) => r.json() as Promise<Board>
  )
  const english = MESSAGES.en.board.defaultColumns
  const untouched =
    board.columns.length === english.length &&
    board.columns.every((c, i) => c.name === english[i])
  if (!untouched) return
  const names = MESSAGES[lang].board.defaultColumns
  await act(() =>
    Promise.all(
      board.columns.map((c, i) => api.updateColumn(c.id, { name: names[i] }))
    )
  )
}

/** "Hello" in each of the seven languages, softly cycling. */
function CyclingHello() {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => setI((n) => (n + 1) % LANGUAGES.length), 1800)
    return () => clearInterval(id)
  }, [])
  const lang = LANGUAGES[i]
  return (
    <p
      aria-hidden="true"
      className="mt-5 h-[1.05em] text-[length:var(--text-display)] leading-none font-semibold tracking-[-0.04em]"
    >
      <span
        key={lang.code}
        lang={lang.code}
        className="inline-block animate-in duration-500 fade-in slide-in-from-bottom-3"
      >
        {lang.hello}
        {lang.code === "zh" ? "！" : "!"}
      </span>
    </p>
  )
}
