"use client"

import { useSyncExternalStore } from "react"
import { addDays, branches, NOW_TIME, OWNER, staff, TODAY } from "@/lib/data"
import { SPOT_IDS, type CheckPhoto, type CheckSpot, type ClinicCheck, type PhonePhoto } from "@/lib/clinic-check"
import { signedInId } from "@/lib/session"

// The daily photos of every branch. In memory only, like bookings; a real build would keep them on the file server.

/** Sample days: today one branch waits, one has not started, one has to repair something. */
function samples(): ClinicCheck[] {
  const open = branches.flatMap((b) => {
    const by = staff.find((s) => s.branchId === b.id && s.role === "receptionist")
    return b.status === "Active" && by ? [{ id: b.id, byId: by.id }] : []
  })
  return open.flatMap((b, at) => {
    const { byId } = b
    return [0, 1, 2, 3, 4, 5, 6].flatMap((ago): ClinicCheck[] => {
      if (at === 1 && (ago === 0 || ago === 3)) return []
      const waits = ago === 0 && at === 0
      const photos = Object.fromEntries(
        SPOT_IDS.map((id, i): [CheckSpot, CheckPhoto] => {
          const bad = ago === 0 && at === 2 && id === "waiting"
          return [id, { from: i % 4 === 3 ? "upload" : "camera", time: `09:${10 + i * 2}`, byId, mark: waits ? undefined : bad ? "bad" : "good", note: bad ? "Not tidy. Please put the magazines away." : undefined }]
        })
      )
      return [{ branchId: b.id, date: addDays(TODAY, -ago), photos, sent: { byId, time: "09:32" }, checkedById: waits ? undefined : OWNER.id }]
    })
  })
}

let state = samples()
const listeners = new Set<() => void>()

function update(next: ClinicCheck[]) {
  state = next
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export const useClinicChecks = () => useSyncExternalStore(subscribe, () => state, () => state)

/** Changes one day of one branch, and starts it when there is nothing yet. */
function change(branchId: string, date: string, edit: (check: ClinicCheck) => ClinicCheck) {
  const at = state.findIndex((c) => c.branchId === branchId && c.date === date)
  update(at < 0 ? [...state, edit({ branchId, date, photos: {} })] : state.map((c, i) => (i === at ? edit(c) : c)))
}

export function addCheckPhoto(branchId: string, spot: CheckSpot, from: CheckPhoto["from"], photo: PhonePhoto) {
  // A photo in place of one that was not good is checked again.
  change(branchId, TODAY, (c) => ({ ...c, photos: { ...c.photos, [spot]: { ...photo, from, byId: signedInId(), note: c.photos[spot]?.note } } }))
}

/** Only with all photos. */
export function sendCheck(branchId: string) {
  change(branchId, TODAY, (c) => (SPOT_IDS.every((id) => c.photos[id]) ? { ...c, sent: { byId: signedInId(), time: NOW_TIME } } : c))
}

export function markPhoto(check: ClinicCheck, spot: CheckSpot, mark: "good" | "bad", note?: string) {
  change(check.branchId, check.date, (c) => ({ ...c, checkedById: signedInId(), photos: { ...c.photos, [spot]: { ...c.photos[spot]!, mark, note } } }))
}

/** Every photo without a mark is good. */
export function markRestGood(check: ClinicCheck) {
  change(check.branchId, check.date, (c) => ({
    ...c,
    checkedById: signedInId(),
    photos: Object.fromEntries(SPOT_IDS.map((id) => [id, c.photos[id]!.mark ? c.photos[id] : { ...c.photos[id]!, mark: "good" as const, note: undefined }])),
  }))
}
