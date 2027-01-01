"use client"

import { useEffect, useSyncExternalStore } from "react"
import { ApiError } from "@/lib/api/client"
import { currentLogin, isLocked, subscribeToSession } from "@/lib/session"

/** What the backend has sent, and why the last try failed. */
export interface Loaded<T> {
  /** Undefined: still loading, or it failed. */
  data?: T
  problem?: string
  /** Nobody else may see it after this person has signed out. */
  of?: string
}

const NOTHING: Loaded<never> = {}

/** Something from the backend that several screens show. All of them see the same, and after a change `reload` brings it up to date. */
export function shared<T>(read: () => Promise<T>) {
  let state: Loaded<T> = NOTHING
  let latest = 0
  const listeners = new Set<() => void>()
  const subscribe = (notify: () => void) => {
    listeners.add(notify)
    return () => listeners.delete(notify)
  }
  const set = (next: Loaded<T>) => {
    state = next
    listeners.forEach((notify) => notify())
  }

  async function reload() {
    const of = currentLogin()?.staffId
    const turn = ++latest
    let next: Loaded<T>
    try {
      next = { data: await read(), of }
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      // What is on the screen stays there.
      next = { data: state.of === of ? state.data : undefined, problem: error.message, of }
    }
    // A slower, older answer never replaces a newer one.
    if (turn === latest && currentLogin()?.staffId === of) set(next)
  }

  return { subscribe, now: () => state, reload }
}
export type Shared<T> = ReturnType<typeof shared<T>>

const nothing = () => NOTHING
/** For a screen: what has come so far. Every time a screen opens it also gets what others have changed meanwhile. */
export function useShared<T>({ subscribe, now, reload }: Shared<T>): Loaded<T> {
  const loaded = useSyncExternalStore<Loaded<T>>(subscribe, now, nothing)
  const person = useSyncExternalStore(subscribeToSession, () => currentLogin()?.staffId, () => undefined)
  const locked = useSyncExternalStore(subscribeToSession, isLocked, () => true)
  useEffect(() => {
    if (person && !locked) void reload()
  }, [person, locked, reload])
  return loaded.of === person ? loaded : NOTHING
}
