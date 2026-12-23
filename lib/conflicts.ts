import { patientName, staffName } from "@/lib/data"
import { formatTime } from "@/lib/format"
import type { Appointment, CalendarBlock, Room } from "@/lib/types"

export interface BookingConflicts {
  room?: Appointment
  doctor?: Appointment
  therapist?: Appointment
  block?: CalendarBlock
  maintenance?: Room
}

const span = (x: { start: string; end: string }) => `${formatTime(x.start)}–${formatTime(x.end)}`

/** One readable line per clash, for the staff booked in `draft`. */
export function describeConflicts({ block, maintenance, room, doctor, therapist }: BookingConflicts, draft: { doctorId: string; therapistId?: string }) {
  return [
    block && `Calendar is blocked ${block.allDay ? "all day" : span(block)} (${block.reason})`,
    maintenance && `${maintenance.name} is under maintenance`,
    room && `Room is booked ${span(room)} for ${patientName(room.patientId)}`,
    doctor && `${staffName(draft.doctorId)} is busy ${span(doctor)}`,
    therapist && `${staffName(draft.therapistId)} is busy ${span(therapist)}`,
  ].filter((line): line is string => !!line)
}
