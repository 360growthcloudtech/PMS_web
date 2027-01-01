import type { Shift as SentShift, StaffMember, VisitMode } from "@/lib/api/clinic"
import { DAYS } from "@/lib/schedule"
import type { WeekHours } from "@/lib/types"

/** The words that the portal shows for a status of the backend. */
export const STATUS_LABELS: Record<StaffMember["status"], string> = { Active: "Active", OnLeave: "On Leave", Left: "Inactive" }

/** Doctors and therapists do treatments and see patients. */
export const seesPatients = ({ kind }: Pick<StaffMember, "kind">) => kind !== "Other"

/** From one row for each working day to Monday to Sunday, with null for a day off. */
export const weekOfHours = (hours: SentShift[]): WeekHours =>
  DAYS.map((_, i) => {
    const day = hours.find((h) => h.weekday === i + 1)
    return day ? { start: day.startsAt, end: day.endsAt, mode: day.mode.toLowerCase() as Lowercase<VisitMode> } : null
  })
export const hoursOfWeek = (week: WeekHours): SentShift[] =>
  week.flatMap((day, i) => (day ? [{ weekday: i + 1, startsAt: day.start, endsAt: day.end, mode: ({ clinic: "Clinic", video: "Video", both: "Both" } as const)[day.mode ?? "clinic"] }] : []))

/** "+919876543210" as "+91 98765 43210". Numbers of other countries stay as they are. */
export const showMobile = (mobile: string) => mobile.replace(/^(\+91)(\d{5})(\d{5})$/, "$1 $2 $3")
