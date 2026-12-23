"use client"

import { useSyncExternalStore } from "react"
import { addPatientRecord, getPatient, patients, replacePatientRecord } from "@/lib/data"
import type { Patient } from "@/lib/types"

// Newly registered patients live in memory for the session, like bookings do.
// A real build would replace this with API calls.
let list = [...patients]
const listeners = new Set<() => void>()

export function registerPatient(patient: Patient) {
  list = [patient, ...list]
  addPatientRecord(patient)
  listeners.forEach((notify) => notify())
}

export function updatePatient(id: string, patch: Partial<Patient>) {
  const current = getPatient(id)
  if (!current) return
  const next = { ...current, ...patch }
  list = list.map((p) => (p.id === id ? next : p))
  replacePatientRecord(next)
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

/** All patients, newest registration first, updating when one is added. */
export function usePatients() {
  return useSyncExternalStore(subscribe, () => list, () => list)
}
