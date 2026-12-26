"use client"

import { useSyncExternalStore } from "react"

// What one shift leaves for the next. Kept in this browser only; a real build would replace this with a server.
interface HandoverNote {
  text: string
  by?: string
  /** ISO timestamp. */
  at?: string
}

const KEY = "pms-handover-note"
const SAMPLE: HandoverNote = { text: "VIP patient Ananya Sharma arrives today for her visit. Please offer the lounge and call the doctor's assistant." }

let state: HandoverNote | null = null
const listeners = new Set<() => void>()

function load(): HandoverNote {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return JSON.parse(saved)
  } catch {
    // Storage blocked or unreadable: the note still works in this tab.
  }
  return SAMPLE
}

export function saveHandoverNote(text: string, by: string) {
  state = { text, by, at: new Date().toISOString() }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {}
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export const useHandoverNote = () => useSyncExternalStore(subscribe, () => (state ??= load()), () => SAMPLE)
