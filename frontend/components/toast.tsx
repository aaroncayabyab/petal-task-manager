"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { useT } from "@/lib/i18n"
import { Pane } from "./glass"

type Toast = {
  id: number
  message: string
  action?: { label: string; run: () => void }
}

const ToastContext = createContext<(t: Omit<Toast, "id">) => void>(() => {})

export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const t = useT()
  const oops = useRef(t.common.oops)
  useEffect(() => {
    oops.current = t.common.oops
  })

  const show = useCallback((t: Omit<Toast, "id">) => {
    clearTimeout(timer.current)
    setToast({ ...t, id: Date.now() })
    timer.current = setTimeout(() => setToast(null), 5000)
  }, [])

  useEffect(() => {
    const onError = (e: Event) =>
      show({ message: oops.current((e as CustomEvent<string>).detail) })
    window.addEventListener("petal:error", onError)
    return () => window.removeEventListener("petal:error", onError)
  }, [show])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
      >
        {toast && (
          <Pane
            key={toast.id}
            near

            radius={28}
            tint={0.62}
            className="toast-pop pointer-events-auto flex h-14 items-center gap-4 pr-2 pl-6 text-[15px] font-semibold"
          >
            <span>{toast.message}</span>
            {toast.action && (
              <button
                className="btn-solid h-10 rounded-full px-5"
                onClick={() => {
                  toast.action!.run()
                  setToast(null)
                }}
              >
                {toast.action.label}
              </button>
            )}
          </Pane>
        )}
      </div>
    </ToastContext.Provider>
  )
}
