"use client"

import * as React from "react"
import { appointments as seedAppointments, getRoom } from "@/lib/data"
import { toMinutes } from "@/lib/data/seed"
import type { Appointment, AppointmentStatus, CalendarBlock, Room } from "@/lib/types"

/**
 * In-memory appointment state for the POC session. New bookings and status
 * changes made in one screen (calendar, live board, doctor queue) show up in
 * all the others. A real build would replace this with API calls.
 */
interface AppointmentStore {
  appointments: Appointment[]
  addAppointment: (a: Omit<Appointment, "id">) => Appointment
  updateStatus: (id: string, status: AppointmentStatus) => void
  moveAppointment: (id: string, to: Pick<Appointment, "date" | "start" | "end" | "doctorId" | "therapistId" | "roomId">) => void
  blocks: CalendarBlock[]
  addBlock: (b: Omit<CalendarBlock, "id">) => void
  removeBlock: (id: string) => void
  findConflicts: (draft: Pick<Appointment, "branchId" | "date" | "start" | "end" | "roomId" | "doctorId" | "therapistId"> & { /** Appointment being moved, which cannot clash with itself. */ id?: string }) => {
    room?: Appointment
    doctor?: Appointment
    therapist?: Appointment
    block?: CalendarBlock
    /** Set when the room is out of use. */
    maintenance?: Room
  }
}

const StoreContext = React.createContext<AppointmentStore | null>(null)

const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  toMinutes(a.start) < toMinutes(b.end) && toMinutes(a.end) > toMinutes(b.start)

export function AppointmentStoreProvider({ children }: { children: React.ReactNode }) {
  const [added, setAdded] = React.useState<Appointment[]>([])
  const [overrides, setOverrides] = React.useState<Record<string, Partial<Appointment>>>({})

  const [blocks, setBlocks] = React.useState<CalendarBlock[]>([])

  const appointments = React.useMemo(() => {
    const all = [...seedAppointments, ...added]
    if (!Object.keys(overrides).length) return all
    return all.map((a) => (overrides[a.id] ? { ...a, ...overrides[a.id] } : a))
  }, [added, overrides])

  const value = React.useMemo<AppointmentStore>(
    () => ({
      appointments,
      addAppointment: (draft) => {
        const appt = { ...draft, id: `AP-NEW-${added.length + 1}` }
        setAdded((prev) => [...prev, appt])
        return appt
      },
      updateStatus: (id, status) => setOverrides((prev) => ({ ...prev, [id]: { ...prev[id], status } })),
      moveAppointment: (id, to) => setOverrides((prev) => ({ ...prev, [id]: { ...prev[id], ...to } })),
      blocks,
      addBlock: (b) => setBlocks((prev) => [...prev, { ...b, id: crypto.randomUUID() }]),
      removeBlock: (id) => setBlocks((prev) => prev.filter((b) => b.id !== id)),
      findConflicts: (draft) => {
        const active = appointments.filter(
          (a) => a.id !== draft.id && a.date === draft.date && !["Cancelled", "No Show"].includes(a.status) && overlaps(a, draft)
        )
        const room = getRoom(draft.roomId)
        return {
          maintenance: room?.status === "Maintenance" ? room : undefined,
          room: room ? active.find((a) => a.roomId === draft.roomId) : undefined,
          doctor: active.find((a) => a.doctorId === draft.doctorId),
          therapist: draft.therapistId ? active.find((a) => a.therapistId === draft.therapistId) : undefined,
          block: blocks.find(
            (b) => b.branchId === draft.branchId && b.date === draft.date && (!b.doctorId || b.doctorId === draft.doctorId) && overlaps(b, draft)
          ),
        }
      },
    }),
    [appointments, added.length, blocks]
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useAppointments() {
  const ctx = React.useContext(StoreContext)
  if (!ctx) throw new Error("useAppointments must be used within AppointmentStoreProvider")
  return ctx
}
