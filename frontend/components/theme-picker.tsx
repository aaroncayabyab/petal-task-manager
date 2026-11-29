"use client"

import { Check } from "lucide-react"
import { useState } from "react"

import { ColorPicker } from "@/components/ui/color-picker"
import { inkOn } from "@/lib/color"
import type { Messages } from "@/lib/i18n"
import { THEMES, type Look } from "@/lib/themes"
import { cn } from "@/lib/utils"

const FIRST_CUSTOM = "#c5b3ea" // where the picker starts the first time: a soft lavender
// The Custom swatch before a colour is picked: "any colour".
const RAINBOW =
  "conic-gradient(#f4a6b8, #f7c08a, #f2d36b, #9fd8b4, #8ec5f0, #b9a7f0, #f4a6b8)"

/**
 * The colour theme choice, in Settings and the welcome: the preset swatches plus Custom,
 * which opens a colour picker. `onPreview` follows the picker live; `onChange` is the pick
 * to keep.
 */
/** A theme's round swatch, with a tick when it's the chosen one. */
function Dot({
  bg,
  ink,
  on,
  size,
}: {
  bg: string
  ink: string
  on: boolean
  size: "md" | "lg"
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-full",
        size === "lg" ? "size-9" : "size-7"
      )}
      style={{ background: bg }}
    >
      {on && (
        <Check
          size={size === "lg" ? 17 : 15}
          strokeWidth={3}
          style={{ color: ink }}
        />
      )}
    </span>
  )
}

export function ThemePicker({
  look,
  onChange,
  onPreview,
  t,
  size = "md",
}: {
  look: Look
  onChange: (look: Look) => void
  onPreview?: (look: Look) => void
  /** Passed in rather than useT(): the welcome shows the language being picked, unsaved. */
  t: Messages
  size?: "md" | "lg"
}) {
  const custom = look.kind === "custom" ? look.color : null
  // The colour Custom comes back to after trying a preset.
  const [lastCustom, setLastCustom] = useState(custom ?? FIRST_CUSTOM)
  const tile = cn(
    "surface flex items-center gap-3 text-left font-semibold transition-transform duration-200 hover:-translate-y-px",
    size === "lg"
      ? "h-16 rounded-[22px] px-4 text-[16px]"
      : "h-14 rounded-[20px] px-3.5 text-[15px]"
  )

  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label={t.settings.theme}
        className="grid grid-cols-2 gap-2.5"
      >
        {THEMES.map((th) => {
          const on = look.kind === "preset" && look.theme === th.id
          return (
            <button
              key={th.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange({ kind: "preset", theme: th.id })}
              className={cn(tile, on && "ring-2 ring-[var(--ink)]")}
            >
              <Dot
                bg={th.swatch}
                ink={th.dark ? "#ffffff" : "#0b1220"}
                on={on}
                size={size}
              />
              {t.settings.themes[th.id]}
            </button>
          )
        })}
        <button
          type="button"
          role="radio"
          aria-checked={!!custom}
          onClick={() => onChange({ kind: "custom", color: lastCustom })}
          className={cn(
            tile,
            "col-span-2",
            custom && "ring-2 ring-[var(--ink)]"
          )}
        >
          <Dot
            bg={custom ?? RAINBOW}
            ink={custom ? inkOn(custom) : ""}
            on={!!custom}
            size={size}
          />
          {t.color.custom}
          {custom && (
            <span className="ml-auto font-mono text-[15px] font-medium text-[var(--ink-2)] uppercase">
              {custom}
            </span>
          )}
        </button>
      </div>
      {custom && (
        <div className="surface rounded-[24px] p-4">
          <ColorPicker
            value={custom}
            onInput={(color) => onPreview?.({ kind: "custom", color })}
            onChange={(color) => {
              setLastCustom(color)
              onChange({ kind: "custom", color })
            }}
          />
          <p className="mt-3 text-[15px] font-medium text-[var(--ink-2)]">
            {t.color.deepHint}
          </p>
        </div>
      )}
    </div>
  )
}
