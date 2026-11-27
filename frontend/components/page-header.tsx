"use client"

import type { ReactNode } from "react"

import { cn } from "@/lib/utils"
import { useSceneTone } from "./scene/use-grade"

/** Headline straight on the photograph, in the page's polarity. */
export function PageHeader({
  title,
  lead,
  className,
}: {
  title: string
  lead?: ReactNode
  className?: string
}) {
  const tone = useSceneTone()
  return (
    <header
      className={cn(
        "scrim",
        tone === "night" ? "on-night" : "on-day",
        className
      )}
    >
      <h1 className="text-[length:var(--text-h2)] leading-none font-semibold tracking-[-0.04em]">
        {title}
      </h1>
      {lead && (
        <p className="mt-3 text-[18px] leading-[1.45] font-medium text-[var(--ink-2)]">
          {lead}
        </p>
      )}
    </header>
  )
}
