const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })
const num = new Intl.NumberFormat("en-IN")

export const formatINR = (value: number) => inr.format(value)
export const formatNumber = (value: number) => num.format(value)

/** Compact rupee figure: ₹1.2L, ₹3.4Cr. */
export function formatINRCompact(value: number) {
  if (Math.abs(value) >= 1_00_00_000) return `₹${(value / 1_00_00_000).toFixed(2)}Cr`
  if (Math.abs(value) >= 1_00_000) return `₹${(value / 1_00_000).toFixed(1)}L`
  if (Math.abs(value) >= 1_000) return `₹${(value / 1_000).toFixed(1)}K`
  return `₹${value}`
}

/** "2026-10-12" → "12 Oct 2026" */
export function formatDate(date: string) {
  if (!date) return "—"
  const [y, m, d] = date.split("-").map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** "2026-10-12" → "12 Oct" */
export function formatDateShort(date: string) {
  const [, m, d] = date.split("-").map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

/** "2026-10" → "Oct 2026" */
export const formatMonth = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`

export function weekday(date: string) {
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]
}

/** "14:30" → "2:30 PM" */
export function formatTime(time: string) {
  if (!time || time === "—") return "—"
  const [h, m] = time.split(":").map(Number)
  const suffix = h >= 12 ? "PM" : "AM"
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suffix}`
}

export const formatPercent = (value: number, digits = 0) => `${(value * 100).toFixed(digits)}%`

export function initials(name: string) {
  return name
    .replace(/^Dr\.\s*/, "")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  manager: "Manager",
  doctor: "Doctor",
  therapist: "Therapist",
  counsellor: "Counsellor",
  pharmacist: "Pharmacist",
  receptionist: "Receptionist",
  patient: "Patient",
}
