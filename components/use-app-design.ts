"use client"

import { useSyncExternalStore } from "react"
import { APP_DESIGN, KINDS, type AppDesign } from "@/lib/app-design"

// The patient app's design. There is no server yet, so it is kept in this browser and the
// app does not read it. Unsaved edits live in memory, so leaving the page does not lose them.
const KEY = "pms-app-design"

interface State {
  saved: AppDesign
  draft: AppDesign | null
}

const initial: State = { saved: APP_DESIGN, draft: null }
let state: State | undefined
const listeners = new Set<() => void>()

function stored(): AppDesign {
  try {
    const design = JSON.parse(localStorage.getItem(KEY) ?? "null") as AppDesign | null
    return design?.sections?.every((s) => s.kind in KINDS && Array.isArray(s.items)) ? design : APP_DESIGN
  } catch {
    return APP_DESIGN
  }
}

const read = () => (state ??= { saved: stored(), draft: null })

function update(next: State) {
  state = next
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export const useAppDesign = () => useSyncExternalStore(subscribe, read, () => initial)

/** Changes the unsaved design, always from its latest state. */
export const editDesign = (change: (design: AppDesign) => AppDesign) => update({ ...read(), draft: change(read().draft ?? read().saved) })
export const discardDesign = () => update({ ...read(), draft: null })

/** False when the browser has no room left, mostly because of uploaded photos. */
export function saveDesign() {
  const { draft } = read()
  if (!draft) return true
  try {
    localStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    return false
  }
  update({ saved: draft, draft: null })
  return true
}
