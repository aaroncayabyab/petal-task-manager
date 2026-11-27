"use client"

import type { CSSProperties, ElementType, ReactNode } from "react"

import { cn } from "@/lib/utils"
import { useSceneTone, useTone, type Tone } from "./scene/use-grade"

type PaneProps = {
  as?: ElementType
  /** Override the page's polarity. */
  tone?: Tone
  /** Fill alpha from the frosted-glass §8 ladder. Defaults per polarity. */
  tint?: number
  radius?: number
  near?: boolean
  /** Arrival stagger in ms; omit for no arrival animation. */
  reveal?: number
  className?: string
  style?: CSSProperties
  children?: ReactNode
} & Record<string, unknown>

/** A frosted pane. Never nest one inside another: the inner blur would go flat. */
export function Pane({
  as: Tag = "div",
  tone,
  tint,
  radius = 36,
  near,
  reveal,
  className,
  style,
  children,
  ...rest
}: PaneProps) {
  const pageTone = useTone()
  const sceneTone = useSceneTone()
  const night = (tone ?? pageTone) === "night"
  // Glass of the opposite polarity to the backdrop (dark glass on a light theme, light glass
  // on a dark theme or at night) needs a heavier fill to hold its text.
  const opposite = night !== (sceneTone === "night")
  const fill = opposite
    ? Math.max(tint ?? 0, 0.62)
    : (tint ?? (night ? 0.35 : 0.42))
  return (
    <Tag
      className={cn(
        "fg relative",
        night && "fg-night",
        near && "fg-near",
        reveal !== undefined && "fg-reveal",
        className
      )}
      style={
        {
          "--tint": fill,
          "--r": `${radius}px`,
          ...(reveal !== undefined && { "--d": `${reveal}ms` }),
          ...style,
        } as CSSProperties
      }
      {...rest}
    >
      {children}
    </Tag>
  )
}
