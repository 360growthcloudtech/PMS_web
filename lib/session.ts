import { OWNER } from "@/lib/data"
import { hasPin, LOCK_MINUTES } from "@/lib/pin"

// Who signed in to the clinic portal on this browser. There is no server yet, so this
// only picks whose screens to show and locks them; it protects nothing.
const KEY = "pms-signed-in"
const LOCKED = "pms-locked"
const USED = "pms-last-used"
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((notify) => notify())

/** Staff id. The super admin when nobody has signed in. */
export const signedInId = () => (typeof window === "undefined" ? null : localStorage.getItem(KEY)) ?? OWNER.id

export function signIn(staffId: string) {
  localStorage.setItem(KEY, staffId)
  unlock()
}

export function signOut() {
  for (const key of [KEY, LOCKED, USED]) localStorage.removeItem(key)
  tell()
}

/** Locked in one tab is locked in all of them, also after a reload. */
export const isLocked = () => localStorage.getItem(LOCKED) !== null

export function lock() {
  // Without a PIN nobody could open it again.
  if (isLocked() || !hasPin(signedInId())) return
  localStorage.setItem(LOCKED, "1")
  tell()
}

export function unlock() {
  localStorage.removeItem(LOCKED)
  noteUse()
  tell()
}

export const noteUse = () => localStorage.setItem(USED, String(Date.now()))

export function lockIfUnused() {
  const used = Number(localStorage.getItem(USED))
  if (used && Date.now() - used > LOCK_MINUTES * 60_000) lock()
}

export function subscribeToSession(notify: () => void) {
  listeners.add(notify)
  // Signing in or locking in another tab.
  window.addEventListener("storage", notify)
  return () => {
    listeners.delete(notify)
    window.removeEventListener("storage", notify)
  }
}
