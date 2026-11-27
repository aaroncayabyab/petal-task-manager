"use client"

import { useEffect, useRef, type RefObject } from "react"

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])'

/** Close on Escape and, when `ref` is given, on a click outside it. */
export function useDismiss(
  open: boolean,
  onClose: () => void,
  ref?: RefObject<HTMLElement | null>
) {
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current()
    const onDown = (e: MouseEvent) =>
      ref?.current && !ref.current.contains(e.target as Node) && close.current()
    document.addEventListener("keydown", onKey)
    if (ref) document.addEventListener("mousedown", onDown)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("mousedown", onDown)
    }
  }, [open, ref])
}

/**
 * Modal behaviour for a dialog panel: focus moves in on open, Tab stays inside,
 * Escape closes, and focus returns to whatever opened it. Pass `active = false`
 * while another modal is stacked on top, so only the topmost one responds.
 */
export function useModal(
  panel: RefObject<HTMLElement | null>,
  onClose: () => void,
  active = true
) {
  useDismiss(active, onClose)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const first =
      panel.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      focusables(panel)[0]
    first?.focus()
    return () => opener?.focus?.()
  }, [panel])

  useEffect(() => {
    if (!active) return
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return
      const list = focusables(panel)
      if (!list.length) return
      const [head, tail] = [list[0], list[list.length - 1]]
      if (!panel.current?.contains(document.activeElement)) {
        e.preventDefault()
        head.focus()
      } else if (e.shiftKey && document.activeElement === head) {
        e.preventDefault()
        tail.focus()
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault()
        head.focus()
      }
    }
    document.addEventListener("keydown", trap)
    return () => document.removeEventListener("keydown", trap)
  }, [panel, active])
}

function focusables(panel: RefObject<HTMLElement | null>) {
  return Array.from(
    panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []
  )
}
