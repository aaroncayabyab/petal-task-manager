"use client"

import { Plus } from "lucide-react"
import { useState } from "react"

import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

/** A one-line "add" field. Resolves the promise before clearing so nothing is lost on error. */
export function QuickAdd({
  placeholder,
  onAdd,
  className,
  autoFocus,
}: {
  placeholder: string
  onAdd: (text: string) => Promise<unknown>
  className?: string
  autoFocus?: boolean
}) {
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const t = useT()
  return (
    <form
      className={cn(
        "surface flex h-13 items-center gap-2 rounded-[22px] pr-1.5 pl-4 focus-within:ring-2 focus-within:ring-[var(--ink)]",
        className
      )}
      onSubmit={async (e) => {
        e.preventDefault()
        const value = text.trim()
        if (!value || busy) return
        setBusy(true)
        try {
          await onAdd(value)
          setText("")
        } finally {
          setBusy(false)
        }
      }}
    >
      <input
        value={text}
        autoFocus={autoFocus}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={500}
        className="min-w-0 flex-1 bg-transparent text-[16px] font-medium outline-none placeholder:text-[var(--ink-2)]"
      />
      <button
        type="submit"
        aria-label={t.common.add}
        disabled={!text.trim() || busy}
        className="btn-solid grid size-10 shrink-0 place-items-center rounded-full disabled:opacity-50"
      >
        <Plus size={19} strokeWidth={2.6} />
      </button>
    </form>
  )
}
