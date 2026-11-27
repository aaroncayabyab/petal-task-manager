"use client"

import { api } from "./api"

/**
 * Show a notification: the browser's own when allowed, otherwise ask the backend for a native
 * macOS one (the desktop app's WebKit has no web notifications).
 */
export function notify(title: string, body: string) {
  if (
    typeof Notification !== "undefined" &&
    Notification.permission === "granted"
  ) {
    new Notification(title, { body, silent: true })
    return
  }
  void api.notify(title, body).catch(() => {})
}

/** Ask for browser notification permission (must run from a click). No-op in the desktop app. */
export function askNotificationPermission() {
  if (
    typeof Notification !== "undefined" &&
    Notification.permission === "default"
  ) {
    void Notification.requestPermission()
  }
}
