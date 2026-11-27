"use client"

import { Check } from "lucide-react"

import type { Language } from "@/lib/api"
import { LANGUAGES } from "@/lib/greetings"
import { cn } from "@/lib/utils"

/** The seven languages as chips, each written in itself (as language pickers should be). */
export function LanguagePicker({
  value,
  onChange,
  label,
}: {
  value: Language
  onChange: (lang: Language) => void
  label: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-2 gap-2"
    >
      {LANGUAGES.map((l) => {
        const selected = l.code === value
        return (
          <button
            key={l.code}
            type="button"
            role="radio"
            aria-checked={selected}
            lang={l.code}
            onClick={() => onChange(l.code)}
            className={cn(
              "surface flex h-12 items-center justify-between gap-2 rounded-[18px] px-4 text-left text-[15px] font-semibold transition-transform duration-200 hover:-translate-y-px",
              selected && "ring-2 ring-[var(--ink)]"
            )}
          >
            {l.native}
            {selected && (
              <span className="grid size-6 place-items-center rounded-full bg-accent">
                <Check size={14} strokeWidth={3} className="text-ink" />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
