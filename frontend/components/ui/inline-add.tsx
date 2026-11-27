"use client"

import { useState } from "react"

import { cn } from "@/lib/utils"

/**
 * A one-shot "type a name, press Enter" field. Escape or blurring while empty cancels.
 * Used for new columns and new tasks.
 */
export function InlineAdd({
  label,
  placeholder,
  maxLength,
  onSubmit,
  onClose,
  className,
}: {
  label: string
  placeholder: string
  maxLength: number
  onSubmit: (value: string) => Promise<unknown>
  onClose: () => void
  className?: string
}) {
  const [value, setValue] = useState("")
  const submit = async () => {
    const v = value.trim()
    if (!v) return onClose()
    await onSubmit(v)
    setValue("")
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <input
        autoFocus
        value={value}
        maxLength={maxLength}
        aria-label={label}
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => {
          if (!value.trim()) onClose()
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose()
        }}
        className={cn("field h-12 w-full px-4", className)}
      />
    </form>
  )
}
