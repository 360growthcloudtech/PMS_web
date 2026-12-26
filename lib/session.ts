import { CURRENT_USERS } from "@/lib/data"

// Who signed in to the clinic portal on this browser. There is no server yet, so this
// only picks whose screens to show; it protects nothing.
const KEY = "pms-signed-in"
const listeners = new Set<() => void>()

/** Staff id. The super admin when nobody has signed in. */
export const signedInId = () => (typeof window === "undefined" ? null : localStorage.getItem(KEY)) ?? CURRENT_USERS["super-admin"].id

export function signIn(staffId: string) {
  localStorage.setItem(KEY, staffId)
  listeners.forEach((notify) => notify())
}

export function subscribeToSession(notify: () => void) {
  listeners.add(notify)
  // Signing in from another tab.
  window.addEventListener("storage", notify)
  return () => {
    listeners.delete(notify)
    window.removeEventListener("storage", notify)
  }
}
