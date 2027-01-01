import dayjs from "dayjs"
import type { Leave, StaffMember } from "@/lib/api/clinic"
import { formatDateShort } from "@/lib/format"

/** Leave of a person who works here. The days are texts such as "2027-01-31", which also compare by date. */
export interface StaffLeave {
  id: string
  person: StaffMember
  from: string
  to: string
  reason: string
  when: "now" | "coming" | "past"
}

export const dayText = (day: Date | dayjs.Dayjs) => dayjs(day).format("YYYY-MM-DD")

/** Doctors first, and then by the first day. */
export function leavesOf(leaves: Leave[], staff: StaffMember[]): StaffLeave[] {
  const today = dayText(new Date())
  const doctorsFirst = (l: StaffLeave) => (l.person.kind === "Doctor" ? 0 : 1)
  return leaves
    .flatMap(({ id, staffId, from, to, reason, isNow }): StaffLeave[] => {
      const person = staff.find((s) => s.id === staffId && s.status !== "Left")
      return person ? [{ id, person, reason, from: dayText(from), to: dayText(to), when: isNow ? "now" : dayText(from) > today ? "coming" : "past" }] : []
    })
    .sort((a, b) => doctorsFirst(a) - doctorsFirst(b) || a.from.localeCompare(b.from) || a.person.name.localeCompare(b.person.name))
}

/** "5 Jan" or "5 Jan – 8 Jan". */
export const leaveDays = ({ from, to }: Pick<StaffLeave, "from" | "to">) => (from === to ? formatDateShort(from) : `${formatDateShort(from)} – ${formatDateShort(to)}`)
export const daysAway = ({ from, to }: Pick<StaffLeave, "from" | "to">) => {
  const days = dayjs(to).diff(from, "day") + 1
  return `${days} ${days === 1 ? "day" : "days"}`
}
/** The first day after the leave. It may still be a day off. */
export const backOn = ({ to }: Pick<StaffLeave, "to">) => formatDateShort(dayText(dayjs(to).add(1, "day")))
