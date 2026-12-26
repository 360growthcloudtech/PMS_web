"use client"

import { useSyncExternalStore } from "react"
import { feedback } from "@/lib/data"
import type { Feedback } from "@/lib/types"

// Which reviews the clinic lets others see. In memory only, like bookings.
let state = feedback
const listeners = new Set<() => void>()

function update(next: Feedback[]) {
  state = next
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export const useReviews = () => useSyncExternalStore(subscribe, () => state, () => state)

/** Returns a function that gives each review the status it had. */
export function setReviewStatus(ids: string[], status: Feedback["status"]) {
  const before = new Map(state.filter((f) => ids.includes(f.id)).map((f) => [f.id, f.status]))
  update(state.map((f) => (before.has(f.id) ? { ...f, status } : f)))
  return () => update(state.map((f) => (before.has(f.id) ? { ...f, status: before.get(f.id)! } : f)))
}
