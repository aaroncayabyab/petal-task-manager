"use client"

import { useRef, useState, type ReactNode } from "react"

import { Pane } from "@/components/glass"
import { Portal } from "@/components/ui/portal"
import { useT } from "@/lib/i18n"
import { useModal } from "@/lib/use-dismiss"
import { cn } from "@/lib/utils"

const KEEP_VISIBLE = 96 // px of the window that always stays on screen while dragging

/**
 * The window a task opens in: a modal pane over a dimmed board. The grip along the top
 * moves it around (to see the board behind it); it opens centred every time.
 */
export function TaskWindow({
  labelledBy,
  onClose,
  active = true,
  onDropFiles,
  children,
  after,
}: {
  labelledBy: string
  onClose: () => void
  /** False while something is stacked on top (the attachment viewer). */
  active?: boolean
  /** Files dropped anywhere on the window (it shows a dashed outline while they hover). */
  onDropFiles?: (files: File[]) => void
  children: ReactNode
  /** Rendered beside the pane, e.g. the attachment viewer. */
  after?: ReactNode
}) {
  const t = useT()
  const panel = useRef<HTMLDivElement>(null)
  useModal(panel, onClose, active)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dropping, setDropping] = useState(false)
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(
    null
  )

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    // Keep part of the window on screen so it can always be dragged back.
    const r = panel.current!.getBoundingClientRect()
    const maxX = (window.innerWidth + r.width) / 2 - KEEP_VISIBLE
    const maxY = (window.innerHeight + r.height) / 2 - KEEP_VISIBLE
    const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v))
    setOffset({
      x: clamp(d.ox + e.clientX - d.x, maxX),
      y: clamp(d.oy + e.clientY - d.y, maxY),
    })
  }

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
      >
        <button
          aria-hidden="true"
          tabIndex={-1}
          className="absolute inset-0 cursor-default bg-[rgb(7_10_18/0.28)]"
          onClick={onClose}
        />
        <Pane
          ref={panel}
          near
          reveal={0}
          tint={0.66}
          radius={36}
          style={{ translate: `${offset.x}px ${offset.y}px` }}
          className={cn(
            "flex max-h-[calc(100svh-40px)] w-[min(620px,100%)] flex-col overflow-hidden",
            dropping &&
              "outline-3 outline-offset-[-10px] outline-[var(--ink)] outline-dashed"
          )}
          {...(onDropFiles && {
            onDragOver: (e: React.DragEvent) => {
              e.preventDefault()
              setDropping(true)
            },
            onDragLeave: () => setDropping(false),
            onDrop: (e: React.DragEvent) => {
              e.preventDefault()
              setDropping(false)
              onDropFiles(Array.from(e.dataTransfer.files))
            },
          })}
        >
          <div
            title={t.task.moveWindow}
            aria-hidden="true"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                ox: offset.x,
                oy: offset.y,
              }
            }}
            onPointerMove={onMove}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onDoubleClick={() => setOffset({ x: 0, y: 0 })}
            className="group/grip flex h-6 shrink-0 cursor-grab touch-none justify-center pt-2.5 active:cursor-grabbing"
          >
            <span className="h-1.5 w-12 rounded-full bg-[color-mix(in_srgb,var(--ink)_22%,transparent)] transition-colors group-hover/grip:bg-[color-mix(in_srgb,var(--ink)_45%,transparent)]" />
          </div>
          {/* Scroll inside the pane so its rim and sheen stay on its edges. */}
          <div className="pane-scroll flex min-h-0 flex-col gap-6 overflow-y-auto px-8 pt-2 pb-8">
            {children}
          </div>
        </Pane>
        {after}
      </div>
    </Portal>
  )
}
