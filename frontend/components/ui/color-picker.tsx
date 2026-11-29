"use client"

import { useRef, useState } from "react"

import { hexToHsv, hsvToHex, inkOn, normaliseHex, type Hsv } from "@/lib/color"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

/**
 * A small in-app colour picker: a saturation/brightness pad, a hue slider and a hex field.
 * `onInput` follows every move (for a live preview); `onChange` fires once a pick settles
 * (pointer released, arrow key, or a valid hex typed), which is when callers save.
 *
 * Drawn with solid fills only, so it can sit on a pane or inside a `.menu-solid` popup.
 */
export function ColorPicker({
  value,
  onChange,
  onInput,
  className,
}: {
  value: string
  onChange: (hex: string) => void
  onInput?: (hex: string) => void
  className?: string
}) {
  const t = useT()
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value))
  const [text, setText] = useState(value)
  // The last `value` prop seen. Only a change to the prop itself (e.g. Reset, or a save
  // landing) moves the picker; callers that save only on `onChange` pass the old colour
  // back while dragging, and that must not pull the picker back.
  const [prop, setProp] = useState(value)
  const pad = useRef<HTMLDivElement>(null)

  if (value !== prop) {
    setProp(value)
    if (value !== hsvToHex(hsv)) {
      const next = hexToHsv(value)
      setHsv(next.s === 0 ? { ...next, h: hsv.h } : next)
    }
    setText(value)
  }

  const hex = hsvToHex(hsv)
  const move = (next: Hsv, settle: boolean) => {
    const out = hsvToHex(next)
    setHsv(next)
    setText(out)
    onInput?.(out)
    if (settle) onChange(out)
  }

  const fromPointer = (e: React.PointerEvent, settle: boolean) => {
    const r = pad.current!.getBoundingClientRect()
    const s = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    move({ ...hsv, s, v }, settle)
  }

  const step = (e: React.KeyboardEvent) => {
    const d = e.shiftKey ? 0.1 : 0.02
    const keys: Record<string, Partial<Hsv>> = {
      ArrowLeft: { s: Math.max(0, hsv.s - d) },
      ArrowRight: { s: Math.min(1, hsv.s + d) },
      ArrowDown: { v: Math.max(0, hsv.v - d) },
      ArrowUp: { v: Math.min(1, hsv.v + d) },
    }
    if (!keys[e.key]) return
    e.preventDefault()
    move({ ...hsv, ...keys[e.key] }, true)
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div
        ref={pad}
        role="slider"
        tabIndex={0}
        aria-label={t.color.shade}
        aria-valuetext={hex}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s * 100)}
        onKeyDown={step}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          fromPointer(e, false)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            fromPointer(e, false)
        }}
        onPointerUp={(e) => fromPointer(e, true)}
        className="relative h-36 w-full cursor-crosshair touch-none rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]"
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hsvToHex({ h: hsv.h, s: 1, v: 1 })})`,
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] shadow-[0_1px_4px_rgb(0_0_0/0.35)]"
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            background: hex,
            borderColor: inkOn(hex) === "#ffffff" ? "#fff" : "#0b1220",
          }}
        />
      </div>

      <input
        type="range"
        min={0}
        max={359}
        value={Math.round(hsv.h)}
        aria-label={t.color.hue}
        onChange={(e) => move({ ...hsv, h: Number(e.target.value) }, false)}
        onPointerUp={() => onChange(hex)}
        onKeyUp={(e) => e.key.startsWith("Arrow") && onChange(hex)}
        className="hue-range h-4 w-full cursor-pointer appearance-none rounded-full"
      />

      <label className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="size-10 shrink-0 rounded-full ring-1 ring-[var(--hairline)]"
          style={{ background: hex }}
        />
        <span className="sr-only">{t.color.hex}</span>
        <input
          value={text}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value)
            // Only a full six-digit colour counts, so "#ab" on the way to "#abcdef" doesn't.
            const full = e.target.value.replace(/^#/, "").length === 6
            const next = full && normaliseHex(e.target.value)
            if (next) {
              move(hexToHsv(next), true)
              setText(e.target.value) // keep what was typed until blur
            }
          }}
          onBlur={() => setText(hex)}
          className="field h-11 min-w-0 flex-1 px-4 font-mono text-[15px] uppercase"
        />
      </label>
    </div>
  )
}
