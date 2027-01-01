import { api, onAccessLost } from "@/lib/api/client"
import type { StaffProfile } from "@/lib/api/clinic"
import { OWNER } from "@/lib/data"
import { LOCK_MINUTES } from "@/lib/login-rules"

// Who has signed in on this browser, shared by all its tabs. The login itself is a cookie that only the backend
// reads. What is kept here only decides what to show; the backend checks every request again.
const LOGIN = "pms-login"
const LOCKED = "pms-locked"
const USED = "pms-last-used"
/** The email that the sign-in page fills in. */
export const EMAIL_KEY = "pms-sign-in-email"
/** How often the backend hears that somebody is working. Without it, it would lock the login. */
const TELL_EVERY = 60_000

const listeners = new Set<() => void>()
const tell = () => listeners.forEach((notify) => notify())
export function subscribeToSession(notify: () => void) {
  listeners.add(notify)
  // Signing in, locking or signing out in another tab.
  window.addEventListener("storage", notify)
  return () => {
    listeners.delete(notify)
    window.removeEventListener("storage", notify)
  }
}

let text = ""
let login: StaffProfile | null = null
/** Null when nobody has signed in. */
export function currentLogin() {
  const now = localStorage.getItem(LOGIN) ?? ""
  if (now !== text) {
    text = now
    login = now ? JSON.parse(now) : null
  }
  return login
}

let notice = ""
/** Why the person has to sign in again. */
export const signInNotice = () => notice

/** After the last step of the sign-in. */
export async function openPortal() {
  const me = await api.login.me()
  notice = ""
  localStorage.setItem(LOGIN, JSON.stringify(me))
  showUnlocked()
}

let toldAt = 0
/** Tells the backend that somebody is working, and brings back a changed name or access. */
export async function refreshLogin() {
  const before = currentLogin()
  if (!before || isLocked() || Date.now() - toldAt < TELL_EVERY) return
  toldAt = Date.now()
  // A lost login or a lock is handled below, and without a connection there is nothing to do now.
  const me = await api.login.me().catch(() => null)
  if (me?.staffId !== before.staffId || currentLogin()?.staffId !== before.staffId) return
  localStorage.setItem(LOGIN, JSON.stringify(me))
  tell()
}

export function signOut() {
  void api.login.signOut().catch(() => {})
  forget()
}
function forget(why = "") {
  viewed = null
  notice = why
  toldAt = 0
  for (const key of [LOGIN, LOCKED, USED]) localStorage.removeItem(key)
  tell()
}

/** Locked in one tab is locked in all of them, also after a reload. */
export const isLocked = () => localStorage.getItem(LOCKED) !== null

export function lock() {
  if (isLocked() || !currentLogin()) return
  showLocked()
  void api.login.lock().catch(() => {})
}
function showLocked() {
  if (isLocked() || !currentLogin()) return
  localStorage.setItem(LOCKED, "1")
  tell()
}
/** The backend has opened the login with the PIN. */
export function showUnlocked() {
  localStorage.removeItem(LOCKED)
  toldAt = Date.now()
  noteUse()
  tell()
}

export const noteUse = () => localStorage.setItem(USED, String(Date.now()))

export function lockIfUnused() {
  const used = Number(localStorage.getItem(USED))
  if (used && Date.now() - used > LOCK_MINUTES * 60_000) lock()
}

onAccessLost({ signedOut: forget, locked: showLocked })

// The pages still show sample data, where people have sample ids. The super admin of the clinic takes the place of the sample one.
export const staffIdOf = (me: StaffProfile) => (me.isSuperAdmin ? OWNER.id : me.staffId)
export function signedInId() {
  const me = typeof window === "undefined" ? null : currentLogin()
  return viewed ?? (me ? staffIdOf(me) : OWNER.id)
}

let viewed: string | null = null
/** The super admin looks at the portal as this user sees it, in this tab and until the page is reloaded. Null: back to the own screens. The login does not change. */
export function viewAs(staffId: string | null) {
  viewed = staffId
  tell()
}
export const viewedId = () => viewed
