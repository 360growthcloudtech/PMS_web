import "server-only"
import { randomBytes } from "node:crypto"
import { isAtBranch, SPOT_IDS, type CheckBranch, type CheckPlace, type CheckSpot, type PhonePhoto } from "@/lib/clinic-check"
import type { Place } from "@/lib/place"

// Brings the photos from a phone to the computer that showed the code. Kept in the memory of this server only, so it works
// with one server and forgets everything at a restart. The backend takes this over: there the code must belong to a login.

const OPEN_WITHIN = 10 * 60_000
const SEND_WITHIN = 60 * 60_000
const MAX_WAITING = 500
/** Of the text of one photo. They come at 1200 px. */
export const MAX_PHOTO = 3_000_000

interface Waiting {
  /** Only the computer knows it, so the code alone does not show the photos. */
  key: string
  branch: CheckBranch
  spots: CheckSpot[]
  until: number
  /** The first phone that opened the code. No other can use it. */
  phone?: string
  photos: Partial<Record<CheckSpot, PhonePhoto>>
  sent: boolean
}

// A reload in development must not lose them.
const store: Map<string, Waiting> = ((globalThis as { phoneChecks?: Map<string, Waiting> }).phoneChecks ??= new Map())

const find = (token: string) => {
  const waiting = store.get(token)
  if (waiting && waiting.until < Date.now()) store.delete(token)
  return store.get(token)
}

export function startPhoneCheck(branch: CheckBranch, spots: CheckSpot[]) {
  for (const token of store.keys()) find(token)
  if (store.size >= MAX_WAITING) return undefined
  const [token, key] = [randomBytes(16).toString("base64url"), randomBytes(16).toString("base64url")]
  const until = Date.now() + OPEN_WITHIN
  store.set(token, { key, branch, spots, until, photos: {}, sent: false })
  return { token, key, until }
}

/** For the computer: how far the phone is. The photos come once, after "Submit". */
export function readPhoneCheck(token: string, key: string) {
  const waiting = find(token)
  if (!waiting || waiting.key !== key) return undefined
  if (waiting.sent) store.delete(token)
  return { opened: !!waiting.phone, sent: waiting.sent, photos: waiting.sent ? waiting.photos : undefined }
}

export function openPhoneCheck(token: string, phone: string) {
  const waiting = find(token)
  if (!waiting || waiting.sent || (waiting.phone && waiting.phone !== phone)) return undefined
  if (!waiting.phone) {
    waiting.phone = phone
    waiting.until = Date.now() + SEND_WITHIN
  }
  return { branch: waiting.branch, spots: waiting.spots }
}

export function addPhonePhoto(token: string, phone: string, spot: CheckSpot, photo: PhonePhoto) {
  const waiting = find(token)
  if (!waiting || waiting.phone !== phone || waiting.sent || !waiting.spots.includes(spot)) return false
  if (waiting.branch.place && !(photo.place && isAtBranch(photo.place, waiting.branch.place))) return false
  waiting.photos[spot] = photo
  return true
}

/** Only with every photo that was asked for. */
export function sendPhoneCheck(token: string, phone: string) {
  const waiting = find(token)
  if (!waiting || waiting.phone !== phone || !waiting.spots.every((id) => waiting.photos[id])) return false
  waiting.sent = true
  return true
}

export const isSpot = (id: unknown): id is CheckSpot => SPOT_IDS.some((s) => s === id)

const isNumber = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n)
export function readPoint(value: unknown): Place | undefined {
  const { lat, lng } = (value ?? {}) as Record<string, unknown>
  return isNumber(lat) && isNumber(lng) ? { lat, lng } : undefined
}
export function readCheckPlace(value: unknown): CheckPlace | undefined {
  const point = readPoint(value)
  const { within } = (value ?? {}) as Record<string, unknown>
  return point && isNumber(within) ? { ...point, within } : undefined
}
