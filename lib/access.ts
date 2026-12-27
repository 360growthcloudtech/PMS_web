import type { Role } from "@/lib/types"

// What each person may open. Saved and shown only: no page is locked by it yet.

export type AccessLevel = "none" | "view" | "edit"

export const ACCESS_AREAS = [
  { group: "Front desk", areas: { appointments: "Appointments", patients: "Patients", chat: "Patient chat" } },
  { group: "Clinical", areas: { notes: "Notes & prescriptions", photos: "Photos & files", consents: "Consents" } },
  { group: "Money", areas: { billing: "Billing", packages: "Packages & loyalty", reports: "Reports" } },
  { group: "Clinic", areas: { inventory: "Inventory & pharmacy", prices: "Prices & templates", staff: "Staff & permissions" } },
]
const AREA_IDS = ACCESS_AREAS.flatMap((g) => Object.keys(g.areas))

type Levels = Record<string, AccessLevel>
const levels = (edit: string, view = ""): Levels => Object.fromEntries(AREA_IDS.map((a) => [a, edit.split(" ").includes(a) ? "edit" : view.split(" ").includes(a) ? "view" : "none"]))

/** Ready-made sets of permissions to start from. */
export const ACCESS_PRESETS: Record<string, { hint: string; levels: Levels }> = {
  Administrator: { hint: "Everything, including staff and prices", levels: levels(AREA_IDS.join(" ")) },
  "Day to day": { hint: "Runs the clinic day to day", levels: levels("appointments patients chat billing packages inventory", "consents reports prices staff") },
  Doctor: { hint: "Patients, notes and consents", levels: levels("appointments patients chat notes photos consents", "packages prices reports") },
  Therapist: { hint: "Treats patients, no money", levels: levels("photos consents", "appointments patients notes") },
  "Front desk": { hint: "Booking, patients and bills", levels: levels("appointments patients chat billing packages", "consents prices") },
  Pharmacist: { hint: "Medicines and stock", levels: levels("inventory", "patients notes billing") },
}

const ROLE_PRESET: Record<Role, string> = {
  super_admin: "Administrator",
  admin: "Administrator",
  user: "Day to day",
  doctor: "Doctor",
  therapist: "Therapist",
  counsellor: "Front desk",
  receptionist: "Front desk",
  pharmacist: "Pharmacist",
}

export const STAFF_ALERTS = {
  booking: { label: "Appointment booked or changed", hint: "As soon as it happens" },
  schedule: { label: "Daily schedule", hint: "Every morning at 8 AM" },
  chat: { label: "New chat message", hint: "When a patient writes" },
}
export type AlertScope = "off" | "own" | "all"
export const ALERT_CHANNELS = ["WhatsApp", "SMS", "Email"]

export interface StaffAccess {
  /** Can sign in at all. */
  login: boolean
  levels: Levels
  /** Sees only patients and appointments booked with them. */
  ownOnly: boolean
  alerts: Record<keyof typeof STAFF_ALERTS, AlertScope>
  channels: string[]
}

export function defaultAccess(role: Role): StaffAccess {
  const treats = role === "doctor" || role === "therapist"
  return {
    login: true,
    levels: ACCESS_PRESETS[ROLE_PRESET[role]].levels,
    ownOnly: role === "therapist",
    alerts: { booking: treats ? "own" : role === "receptionist" ? "all" : "off", schedule: treats ? "own" : "off", chat: role === "doctor" ? "own" : role === "receptionist" ? "all" : "off" },
    channels: ["WhatsApp"],
  }
}

/** Name of the ready-made set these levels match, or "Custom". */
export const presetOf = (l: Levels) => Object.keys(ACCESS_PRESETS).find((p) => AREA_IDS.every((a) => ACCESS_PRESETS[p].levels[a] === l[a])) ?? "Custom"
