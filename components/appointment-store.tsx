"use client"

import * as React from "react"
import { appointments as seedAppointments, getRoom } from "@/lib/data"
import { toMinutes } from "@/lib/data/seed"
import type { Appointment, AppointmentStatus } from "@/lib/types"

/**
 * In-memory appointment state for the POC session. New bookings and status
 * changes made in one screen (calendar, live board, doctor queue) show up in
 * all the others. A real build would replace this with API calls.
 */
interface AppointmentStore {
  appointments: Appointment[]
  addAppointment: (a: Omit<Appointment, "id">) => Appointment
  updateStatus: (id: string, status: AppointmentStatus) => void
  findConflicts: (draft: Pick<Appointment, "date" | "start" | "end" | "roomId" | "doctorId" | "therapistId">) => {
    room?: Appointment
    doctor?: Appointment
    therapist?: Appointment
  }
}

const StoreContext = React.createContext<AppointmentStore | null>(null)

const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  toMinutes(a.start) < toMinutes(b.end) && toMinutes(a.end) > toMinutes(b.start)

export function AppointmentStoreProvider({ children }: { children: React.ReactNode }) {
  const [added, setAdded] = React.useState<Appointment[]>([])
  const [overrides, setOverrides] = React.useState<Record<string, AppointmentStatus>>({})

  const appointments = React.useMemo(() => {
    const all = [...seedAppointments, ...added]
    if (!Object.keys(overrides).length) return all
    return all.map((a) => (overrides[a.id] ? { ...a, status: overrides[a.id] } : a))
  }, [added, overrides])

  const value = React.useMemo<AppointmentStore>(
    () => ({
      appointments,
      addAppointment: (draft) => {
        const appt = { ...draft, id: `AP-NEW-${added.length + 1}` }
        setAdded((prev) => [...prev, appt])
        return appt
      },
      updateStatus: (id, status) => setOverrides((prev) => ({ ...prev, [id]: status })),
      findConflicts: (draft) => {
        const active = appointments.filter(
          (a) => a.date === draft.date && !["Cancelled", "No Show"].includes(a.status) && overlaps(a, draft)
        )
        const room = getRoom(draft.roomId)
        return {
          room: room ? active.find((a) => a.roomId === draft.roomId) : undefined,
          doctor: active.find((a) => a.doctorId === draft.doctorId),
          therapist: draft.therapistId ? active.find((a) => a.therapistId === draft.therapistId) : undefined,
        }
      },
    }),
    [appointments, added.length]
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useAppointments() {
  const ctx = React.useContext(StoreContext)
  if (!ctx) throw new Error("useAppointments must be used within AppointmentStoreProvider")
  return ctx
}
