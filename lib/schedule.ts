import type { Shift, Staff, StaffLeave, VisitMode, WeekHours } from "@/lib/types"

/** Same order as `WeekHours`. */
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
export const DEFAULT_SHIFT: Shift = { start: "10:00", end: "19:00" }

export const VISIT_MODES: Record<VisitMode, string> = { clinic: "In-clinic", video: "Online", both: "Both" }
export const modeOf = (s: Shift): VisitMode => s.mode ?? "clinic"

export const weekOf = (shift: Shift, from = 0, to = 5): WeekHours => DAYS.map((_, i) => (i >= from && i <= to ? { ...shift } : null))

export const dayIndex = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7

/** "10:00" → "10 AM", "09:30" → "9:30 AM" */
export function shortTime(time: string) {
  const [h, m] = time.split(":").map(Number)
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h >= 12 ? "PM" : "AM"}`
}
export const shiftText = (s: Shift) => `${shortTime(s.start)} – ${shortTime(s.end)}`

/** Day numbers in a few words, days in a row joined: "Mon – Sat", "Tue – Fri, Sun". */
function daysText(on: number[]) {
  const runs: number[][] = []
  for (const i of on) {
    const run = runs.at(-1)
    if (run && run.at(-1) === i - 1) run.push(i)
    else runs.push([i])
  }
  return runs.map((r) => (r.length > 2 ? `${DAYS[r[0]]} – ${DAYS[r.at(-1)!]}` : r.map((i) => DAYS[i]).join(", "))).join(", ")
}

/** Days with the same timing and visit type together, in the order of the week. */
export function hoursLines(hours: WeekHours) {
  const lines: { on: number[]; shift: Shift }[] = []
  hours.forEach((shift, i) => {
    if (!shift) return
    const same = lines.find((l) => l.shift.start === shift.start && l.shift.end === shift.end && modeOf(l.shift) === modeOf(shift))
    if (same) same.on.push(i)
    else lines.push({ on: [i], shift })
  })
  return lines.map(({ on, shift }) => ({ days: daysText(on), shift }))
}

/** Working days and timings in a few words, e.g. "Mon – Sat" and "10 AM – 6 PM". */
export function hoursSummary(hours: WeekHours) {
  const on = hours.flatMap((s, i) => (s ? [i] : []))
  if (!on.length) return { days: "No working days", time: "–" }
  const times = new Set(hours.flatMap((s) => (s ? [shiftText(s)] : [])))
  return { days: daysText(on), time: times.size === 1 ? [...times][0] : "Timings vary by day" }
}

export function hoursProblem(hours: WeekHours) {
  if (!hours.some(Boolean)) return "Choose at least one working day"
  const bad = hours.findIndex((s) => s && (!s.start || !s.end || s.end <= s.start))
  return bad >= 0 ? `${DAYS[bad]}: end time must be after the start time` : ""
}

/** The person's shift on a date, or why they are away. */
export function shiftOn(person: Staff, date: string, leaves: StaffLeave[]): { shift: Shift | null; reason: string } {
  if (person.status !== "Active") return { shift: null, reason: person.status === "On Leave" ? "On leave" : "Inactive" }
  const leave = leaves.find((l) => l.staffId === person.id && l.from <= date && date <= l.to)
  if (leave) return { shift: null, reason: leave.reason || "On leave" }
  const shift = person.hours[dayIndex(date)]
  return { shift, reason: shift ? "" : "Day off" }
}
