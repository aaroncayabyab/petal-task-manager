"use client"

import { useCallback, useRef, useState } from "react"

import { useDismiss } from "./use-dismiss"

/**
 * Open/close state for a small popup menu: closes on Escape or a click outside `ref`.
 * `onClose` runs whenever it closes (e.g. to reset a sub-view).
 */
export function useMenu(onClose?: () => void) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    onClose?.()
  }, [onClose])
  useDismiss(open, close, ref)
  const toggle = () => (open ? close() : setOpen(true))
  return { open, setOpen, ref, close, toggle }
}
