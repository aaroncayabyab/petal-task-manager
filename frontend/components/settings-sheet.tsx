"use client"

import {
  Check,
  Minus,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  X,
} from "lucide-react"
import { useTheme } from "next-themes"
import { useCallback, useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import useSWR, { mutate } from "swr"

import { api, type Language, type Mode, type Settings } from "@/lib/api"
import { baseLanguage, LANGUAGES, languageFor } from "@/lib/greetings"
import { act, refreshAll, useLocalDate, useSettings } from "@/lib/hooks"
import { forgetLocalPreferences, useT, type Messages } from "@/lib/i18n"
import { askNotificationPermission } from "@/lib/notify"
import { applyTheme, switchMode, THEMES } from "@/lib/themes"
import { useModal } from "@/lib/use-dismiss"
import { cn } from "@/lib/utils"
import { Pane } from "./glass"
import { LanguagePicker } from "./language-picker"
import { LOGOS, LogoMark } from "./petal-mark"
import { ConfirmDialog } from "./ui/confirm-dialog"

const MODES: { id: Mode; Icon: typeof Sun }[] = [
  { id: "light", Icon: Sun },
  { id: "dark", Icon: Moon },
  { id: "system", Icon: Monitor },
]

/** How long the sheet takes to slide away; it stays mounted until then. */
const CLOSE_MS = 280

type Save = (patch: Partial<Settings>) => void

/** The settings sheet, sliding in from the right edge (next to its bottom-right button). */
export function SettingsSheet({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { data } = useSettings()
  if (!open || !data) return null
  return <SettingsPanel data={data} onClose={onClose} />
}

function SettingsPanel({
  data,
  onClose,
}: {
  data: Settings
  onClose: () => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  const t = useT()
  const [closing, setClosing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [resetting, setResetting] = useState(false)

  // Slide out, then unmount.
  const close = useCallback(() => setClosing(true), [])
  useEffect(() => {
    if (!closing) return
    const id = setTimeout(onClose, CLOSE_MS)
    return () => clearTimeout(id)
  }, [closing, onClose])

  useModal(panel, close, !confirming) // the confirm dialog owns Escape/Tab while open

  const { setTheme } = useTheme()

  const save: Save = (patch) => {
    if (patch.theme) applyTheme(patch.theme) // feel instant
    if (patch.mode) {
      const mode = patch.mode
      // Commit the mode and every component that reads it synchronously inside the
      // transition, so the "new" snapshot is fully switched.
      switchMode(() =>
        flushSync(() => {
          setTheme(mode)
          void mutate("/api/settings", { ...data, mode }, { revalidate: false })
        })
      )
    }
    void mutate("/api/settings", { ...data, ...patch }, { revalidate: false })
    void act(() => api.updateSettings(patch))
  }

  const reset = async () => {
    setResetting(true)
    await act(() => api.reset())
    forgetLocalPreferences()
    await refreshAll() // settings come back un-onboarded, so the welcome takes over
  }

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      data-state={closing ? "closing" : "open"}
    >
      <button
        aria-hidden="true"
        tabIndex={-1}
        className="sheet-backdrop absolute inset-0 cursor-default bg-[rgb(7_10_18/0.18)]"
        onClick={close}
      />
      <Pane
        ref={panel}
        near
        tint={0.62}
        className="sheet-panel absolute top-5 right-5 bottom-5 flex w-[min(420px,calc(100vw-40px))] flex-col overflow-hidden"
      >
        {/* Scroll inside the pane, never the pane itself: its rim and sheen are drawn on the
            pane's box and would otherwise scroll away with the content as a stray line. */}
        <div className="pane-scroll flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto p-8">
          <header className="flex items-center justify-between">
            <h2
              id="settings-title"
              className="text-[32px] font-semibold tracking-[-0.03em]"
            >
              {t.settings.title}
            </h2>
            <button
              onClick={close}
              aria-label={t.common.close}
              className="btn-ghost grid size-10 place-items-center rounded-full"
            >
              <X size={20} strokeWidth={2.4} />
            </button>
          </header>

          <NameField
            initial={data.name}
            onSave={(name) => save({ name })}
            t={t}
          />

          <Section title={t.settings.language} hint={t.settings.languageHint}>
            <LanguagePicker
              value={data.ui_language}
              label={t.settings.language}
              onChange={(ui_language) => save({ ui_language })}
            />
          </Section>

          <GreetingSettings data={data} save={save} t={t} />

          <Section title={t.settings.theme}>
            <div className="grid grid-cols-2 gap-2.5">
              {THEMES.map((theme) => (
                <button
                  key={theme.id}
                  onClick={() => save({ theme: theme.id })}
                  aria-pressed={data.theme === theme.id}
                  className={cn(
                    "surface flex h-14 items-center gap-3 rounded-[20px] px-3.5 text-left text-[15px] font-semibold transition-transform duration-200 hover:-translate-y-px",
                    data.theme === theme.id && "ring-2 ring-[var(--ink)]"
                  )}
                >
                  <span
                    className="grid size-7 shrink-0 place-items-center rounded-full"
                    style={{ background: theme.swatch }}
                  >
                    {data.theme === theme.id && (
                      <Check
                        size={15}
                        strokeWidth={3}
                        className={theme.dark ? "text-white" : "text-ink"}
                      />
                    )}
                  </span>
                  {t.settings.themes[theme.id]}
                </button>
              ))}
            </div>
          </Section>

          <Section title={t.settings.logo}>
            <div className="grid grid-cols-4 gap-2.5">
              {LOGOS.map((logo) => (
                <button
                  key={logo}
                  onClick={() => save({ logo })}
                  aria-pressed={data.logo === logo}
                  className={cn(
                    "surface flex flex-col items-center gap-1.5 rounded-[20px] pt-3 pb-2.5 text-[15px] font-semibold transition-transform duration-200 hover:-translate-y-px",
                    data.logo === logo && "ring-2 ring-[var(--ink)]"
                  )}
                >
                  <LogoMark logo={logo} size={34} />
                  {t.settings.logos[logo]}
                </button>
              ))}
            </div>
          </Section>

          <Section
            title={t.settings.appearance}
            hint={t.settings.appearanceHint}
            hintBelow
          >
            <div className="surface grid grid-cols-3 gap-1 rounded-full p-1">
              {MODES.map(({ id, Icon }) => (
                <button
                  key={id}
                  onClick={() => save({ mode: id })}
                  aria-pressed={data.mode === id}
                  className={cn(
                    "flex h-11 items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-colors duration-200",
                    data.mode === id
                      ? "btn-solid"
                      : "hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
                  )}
                >
                  <Icon size={16} strokeWidth={2.4} />
                  {t.settings.modes[id]}
                </button>
              ))}
            </div>
            <ToggleRow
              id="dim-hint"
              title={t.settings.dim}
              hint={t.settings.dimHint}
              checked={data.dim_with_time}
              onChange={(dim_with_time) => save({ dim_with_time })}
            />
            <ToggleRow
              id="cute-hint"
              title={t.settings.cute}
              hint={t.settings.cuteHint}
              checked={data.cute}
              onChange={(cute) => save({ cute })}
            />
          </Section>

          <Section title={t.settings.focusTitle}>
            <div className="surface flex flex-col divide-y divide-[var(--hairline)] rounded-[20px] px-4">
              <Stepper
                label={t.settings.focusLen}
                value={data.focus_minutes}
                min={1}
                max={180}
                step={5}
                format={t.settings.minutes}
                onChange={(focus_minutes) => save({ focus_minutes })}
              />
              <Stepper
                label={t.settings.breakLen}
                value={data.break_minutes}
                min={1}
                max={60}
                step={1}
                format={t.settings.minutes}
                onChange={(break_minutes) => save({ break_minutes })}
              />
              <Stepper
                label={t.settings.longLen}
                value={data.long_break_minutes}
                min={1}
                max={90}
                step={5}
                format={t.settings.minutes}
                onChange={(long_break_minutes) => save({ long_break_minutes })}
              />
              <Stepper
                label={t.settings.longEvery}
                value={data.long_break_every}
                min={2}
                max={12}
                step={1}
                format={t.settings.sessionsN}
                onChange={(long_break_every) => save({ long_break_every })}
              />
            </div>
            <ToggleRow
              id="auto-hint"
              title={t.settings.autoStart}
              hint={t.settings.autoStartHint}
              checked={data.focus_auto_start}
              onChange={(focus_auto_start) => save({ focus_auto_start })}
            />
            <div className="surface flex flex-col divide-y divide-[var(--hairline)] rounded-[20px] px-4">
              <SwitchLine
                label={t.settings.chime}
                checked={data.focus_chime}
                onChange={(focus_chime) => save({ focus_chime })}
              />
              <SwitchLine
                label={t.settings.notifyFocus}
                checked={data.focus_notify}
                onChange={(focus_notify) => {
                  if (focus_notify) askNotificationPermission()
                  save({ focus_notify })
                }}
              />
            </div>
          </Section>

          <Section title={t.settings.reminders}>
            <ToggleRow
              id="reminders-hint"
              title={t.settings.remindersToggle}
              hint={t.settings.remindersHint}
              checked={data.reminders_enabled}
              onChange={(reminders_enabled) => {
                if (reminders_enabled) askNotificationPermission()
                save({ reminders_enabled })
              }}
            />
            {data.reminders_enabled && (
              <div className="grid grid-cols-2 gap-2.5">
                <TimeField
                  label={t.settings.morning}
                  value={data.reminder_morning}
                  onChange={(reminder_morning) => save({ reminder_morning })}
                />
                <TimeField
                  label={t.settings.evening}
                  value={data.reminder_evening}
                  onChange={(reminder_evening) => save({ reminder_evening })}
                />
              </div>
            )}
          </Section>

          <Section title={t.settings.reset} hint={t.settings.resetHint}>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex h-12 items-center justify-center gap-2 self-start rounded-full border-2 border-accent-deep px-5 text-[15px] font-semibold text-accent-deep transition-colors hover:bg-accent-soft"
            >
              <RotateCcw size={16} strokeWidth={2.4} /> {t.settings.resetButton}
            </button>
          </Section>

          <AppVersion />
        </div>
      </Pane>
      {confirming && (
        <ConfirmDialog
          title={t.settings.confirmTitle}
          body={t.settings.confirmBody}
          cancelLabel={t.settings.cancel}
          confirmLabel={
            resetting ? t.settings.resetting : t.settings.confirmReset
          }
          busy={resetting}
          onCancel={() => setConfirming(false)}
          onConfirm={() => void reset()}
        />
      )}
    </div>
  )
}

/** A labelled on/off row. Not a <label>: a click on the switch would bubble and toggle twice. */
function ToggleRow({
  id,
  title,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string
  title: string
  /** Accessible name for the switch, when it needs more context than the title. */
  label?: string
  hint: string
  checked: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <div className="surface flex min-h-14 items-center gap-3 rounded-[20px] px-4 py-2">
      <div className="flex-1">
        <p className="text-[15px] font-semibold">{title}</p>
        <p id={id} className="text-[15px] font-medium text-[var(--ink-2)]">
          {hint}
        </p>
      </div>
      <Switch
        checked={checked}
        onChange={onChange}
        label={label ?? title}
        describedBy={id}
      />
    </div>
  )
}

function Section({
  title,
  hint,
  hintBelow,
  children,
}: {
  title: string
  hint?: string
  hintBelow?: boolean
  children: React.ReactNode
}) {
  const hintEl = hint && (
    <p className="text-[15px] leading-snug font-medium text-[var(--ink-2)]">
      {hint}
    </p>
  )
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-[15px] font-semibold">{title}</legend>
      {!hintBelow && hintEl}
      {children}
      {hintBelow && hintEl}
    </fieldset>
  )
}

function NameField({
  initial,
  onSave,
  t,
}: {
  initial: string
  onSave: (name: string) => void
  t: Messages
}) {
  const [name, setName] = useState(initial)
  const commit = () => {
    const trimmed = name.trim()
    if (trimmed && trimmed !== initial) onSave(trimmed)
    else setName(initial)
  }
  return (
    <label className="flex flex-col gap-3">
      <span className="text-[15px] font-semibold">{t.settings.name}</span>
      <input
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="field h-13 rounded-[20px] px-4 text-[18px]"
        placeholder={t.settings.namePlaceholder}
      />
    </label>
  )
}

/** Daily rotation on/off, the fixed greeting language when it's off, and a just-for-today pick. */
function GreetingSettings({
  data,
  save,
  t,
}: {
  data: Settings
  save: Save
  t: Messages
}) {
  const date = useLocalDate()
  if (!date) return null
  const base = baseLanguage(data, date)
  const today = languageFor(data, date)
  const overridden = today.code !== base.code
  const name = (code: Language) => t.languages[code]
  const option = (code: Language) => {
    const native = LANGUAGES.find((l) => l.code === code)!.native
    return native === name(code) ? native : `${native} · ${name(code)}`
  }

  return (
    <Section title={t.settings.greeting}>
      <ToggleRow
        id="rotate-hint"
        title={t.settings.rotate}
        label={t.settings.rotateLabel}
        hint={t.settings.rotateHint(LANGUAGES.length)}
        checked={data.greeting_rotate}
        onChange={(on) => save({ greeting_rotate: on })}
      />

      {!data.greeting_rotate && (
        <select
          aria-label={t.settings.fixed}
          value={data.greeting_language}
          onChange={(e) =>
            save({ greeting_language: e.target.value as Language })
          }
          className="field h-12 px-3"
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {option(l.code)}
            </option>
          ))}
        </select>
      )}

      <label className="mt-1 flex flex-col gap-2">
        <span className="text-[15px] font-semibold">
          {t.settings.justToday}
        </span>
        <select
          aria-label={t.settings.justToday}
          value={overridden ? today.code : ""}
          onChange={(e) =>
            save(
              e.target.value
                ? {
                    greeting_today: e.target.value as Language,
                    greeting_today_date: date,
                  }
                : { greeting_today: null, greeting_today_date: null }
            )
          }
          className="field h-12 px-3"
        >
          <option value="">
            {data.greeting_rotate
              ? t.settings.rotationToday(name(base.code))
              : t.settings.yourGreeting(name(base.code))}
          </option>
          {LANGUAGES.filter((l) => l.code !== base.code).map((l) => (
            <option key={l.code} value={l.code}>
              {option(l.code)}
            </option>
          ))}
        </select>
        <span className="text-[15px] leading-snug font-medium text-[var(--ink-2)]">
          {overridden
            ? t.settings.untilMidnight(name(today.code))
            : t.settings.pickToday}
        </span>
      </label>
    </Section>
  )
}

function Switch({
  checked,
  onChange,
  label,
  describedBy,
}: {
  checked: boolean
  onChange: (on: boolean) => void
  label: string
  describedBy?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-8 w-13 shrink-0 rounded-full transition-colors duration-200",
        checked
          ? "bg-accent"
          : "bg-[color-mix(in_srgb,var(--ink)_22%,transparent)]"
      )}
    >
      <span
        className={cn(
          "absolute top-1 left-1 size-6 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.3)] transition-transform duration-200",
          checked && "translate-x-5"
        )}
      />
    </button>
  )
}

/** A number with − / + buttons, e.g. "Focus  − 25 min +". */
function Stepper({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  format: (n: number) => string
  onChange: (n: number) => void
}) {
  // Steps snap to the grid (25 → 30 → 35), and never leave the allowed range.
  const down = Math.max(
    min,
    value % step ? value - (value % step) : value - step
  )
  const up = Math.min(max, value - (value % step) + step)
  return (
    <div
      className="flex min-h-13 items-center justify-between gap-3 py-1.5"
      role="group"
      aria-label={label}
    >
      <span className="text-[15px] font-semibold">{label}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`${label} −`}
          disabled={value <= min}
          onClick={() => onChange(down)}
          className="btn-ghost grid size-9 place-items-center rounded-full disabled:opacity-35"
        >
          <Minus size={16} strokeWidth={2.5} />
        </button>
        <span
          className="min-w-[72px] text-center text-[15px] font-semibold tabular-nums"
          aria-live="polite"
        >
          {format(value)}
        </span>
        <button
          type="button"
          aria-label={`${label} +`}
          disabled={value >= max}
          onClick={() => onChange(up)}
          className="btn-ghost grid size-9 place-items-center rounded-full disabled:opacity-35"
        >
          <Plus size={16} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  )
}

/** A compact label + switch line, for lists of simple on/off options. */
function SwitchLine({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-3 py-1.5">
      <span className="text-[15px] font-semibold">{label}</span>
      <Switch checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

/** A local time ("09:00"), saved when a complete time is entered. */
function TimeField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-[15px] font-semibold">{label}</span>
      <input
        type="time"
        value={value}
        onChange={(e) =>
          /^\d\d:\d\d$/.test(e.target.value) && onChange(e.target.value)
        }
        className="field h-12 px-4 tabular-nums"
      />
    </label>
  )
}

/** "Petal 0.2.0": which version is installed (from the backend that serves this page). */
function AppVersion() {
  const { data } = useSWR<{ version: string }>("/api/health")
  if (!data?.version) return null
  return (
    <p className="mt-auto text-center text-[15px] font-medium text-[var(--ink-2)] tabular-nums">
      Petal {data.version}
    </p>
  )
}
