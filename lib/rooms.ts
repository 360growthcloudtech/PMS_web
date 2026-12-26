import { type BranchFilter, inFilter, NOW_TIME, rooms, TODAY } from "@/lib/data"
import { toMinutes } from "@/lib/data/seed"
import { formatTime } from "@/lib/format"
import type { Appointment, Room } from "@/lib/types"

const OPEN_MINUTES = toMinutes("20:00") - toMinutes("09:00")

export type RoomState = "free" | "busy" | "cleaning" | "maintenance"

export const ROOM_STATE_COLORS: Record<RoomState, string> = {
  free: "#16a34a",
  busy: "#dc2626",
  cleaning: "#f59e0b",
  maintenance: "#94a3b8",
}

/** What a room is doing right now, from today's bookings. */
export function roomStatusNow(room: Room, appointments: Appointment[]): { state: RoomState; label: string; appointment?: Appointment } {
  if (room.status === "Maintenance") return { state: "maintenance", label: "Maintenance" }
  const todays = appointments.filter((a) => a.roomId === room.id && a.date === TODAY)
  const appointment =
    todays.find((a) => a.status === "In Session") ??
    todays.find((a) => ["Booked", "Confirmed", "Arrived", "Waiting"].includes(a.status) && a.start <= NOW_TIME && a.end > NOW_TIME)
  if (appointment) return { state: "busy", label: appointment.end > NOW_TIME ? `Till ${formatTime(appointment.end)}` : "Busy", appointment }
  if (room.status === "Cleaning") return { state: "cleaning", label: "Cleaning" }
  return { state: "free", label: "Free" }
}

/** Booked share of opening hours per room over `days` days. */
export function roomUtilisation(appointments: Appointment[], branch: BranchFilter, from: string, to: string, days: number) {
  return rooms
    .filter((r) => inFilter(r.branchId, branch))
    .map((room) => {
      const bookings = appointments.filter((a) => a.roomId === room.id && a.date >= from && a.date <= to && !["Cancelled", "No Show"].includes(a.status))
      const minutes = bookings.reduce((sum, a) => sum + toMinutes(a.end) - toMinutes(a.start), 0)
      return { room: room.name, branchId: room.branchId, type: room.type, status: room.status, bookings: bookings.length, hours: Math.round(minutes / 6) / 10, utilisation: minutes / (OPEN_MINUTES * days) }
    })
}
