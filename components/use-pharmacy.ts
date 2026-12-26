"use client"

import { useMemo, useSyncExternalStore } from "react"
import { useClinicRecords } from "@/components/use-clinic-records"
import { getPatient, prescriptions as seeded, TODAY } from "@/lib/data"
import { demoGiven, type Given, GIVEN_BEFORE, type WaitingRx } from "@/lib/pharmacy"
import { signedInId } from "@/lib/session"

// Medicines given to patients. In memory only, like stock and bills. Newest first.
let given: Given[] = demoGiven().sort((a, b) => b.date.localeCompare(a.date))
const listeners = new Set<() => void>()

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function recordGiven(entry: Omit<Given, "id" | "date" | "byId">) {
  const saved: Given = { ...entry, id: crypto.randomUUID(), date: TODAY, byId: signedInId() }
  given = [saved, ...given]
  listeners.forEach((notify) => notify())
  return saved
}

/** What was given, and the prescriptions still waiting: also those doctors write this session. */
export function usePharmacy() {
  const list = useSyncExternalStore(subscribe, () => given, () => given)
  const { records } = useClinicRecords()
  return useMemo(() => {
    const written = records.flatMap((r) => (r.kind === "prescription" ? [r.prescription] : [])).reverse()
    const recent = seeded.filter((rx) => rx.date >= GIVEN_BEFORE).sort((a, b) => b.date.localeCompare(a.date))
    const waiting = [...written, ...recent].flatMap<WaitingRx>((rx) => {
      const last = list.find((g) => g.rxId === rx.id)
      const medicines = last ? rx.medicines.filter((m) => last.later.includes(m.name)) : rx.medicines
      return medicines.length ? [{ rx, medicines, branchId: getPatient(rx.patientId)?.branchId ?? "" }] : []
    })
    return { waiting, given: list.filter((g) => g.lines.length > 0), prescriptions: [...written, ...seeded] }
  }, [list, records])
}
