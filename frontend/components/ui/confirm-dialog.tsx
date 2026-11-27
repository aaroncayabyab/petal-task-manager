"use client"

import { TriangleAlert } from "lucide-react"
import { useRef } from "react"

import { Pane } from "@/components/glass"
import { useModal } from "@/lib/use-dismiss"
import { Portal } from "./portal"

/** An "are you sure?" dialog for destructive actions. Focus starts on Cancel. */
export function ConfirmDialog({
  title,
  body,
  cancelLabel,
  confirmLabel,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string
  body: string
  cancelLabel: string
  confirmLabel: string
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  useModal(panel, () => !busy && onCancel())
  return (
    <Portal>
      <div
        className="fixed inset-0 z-[60] grid place-items-center p-5"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[rgb(7_10_18/0.45)]"
        />
        <Pane
          ref={panel}
          near
          reveal={0}
          tint={0.72}
          radius={32}
          className="flex w-[min(460px,100%)] flex-col gap-5 p-8"
        >
          <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent-deep">
            <TriangleAlert size={22} strokeWidth={2.4} />
          </span>
          <h2
            id="confirm-title"
            className="text-[24px] font-semibold tracking-[-0.02em]"
          >
            {title}
          </h2>
          <p
            id="confirm-body"
            className="text-[16px] leading-relaxed font-medium text-[var(--ink-2)]"
          >
            {body}
          </p>
          <div className="mt-2 flex flex-wrap justify-end gap-3">
            <button
              data-autofocus
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="btn-ghost h-12 rounded-full px-5 text-[16px] font-semibold"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="h-12 rounded-full bg-accent-deep px-6 text-[16px] font-semibold text-on-accent-deep transition-[filter] hover:brightness-105 disabled:opacity-60"
            >
              {confirmLabel}
            </button>
          </div>
        </Pane>
      </div>
    </Portal>
  )
}
