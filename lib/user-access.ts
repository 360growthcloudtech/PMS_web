// What a user may see and do. The super admin gives each user a place (zones or branches) and a role.
// Every role sets one level for each area. This only hides screens; the backend checks every request itself.
import type { Level } from "@/lib/api/clinic"
import type { Zone } from "@/lib/types"

export const USER_LEVELS = {
  none: { label: "No access", hint: "Hidden" },
  numbers: { label: "Numbers", hint: "Totals only, no names" },
  list: { label: "List", hint: "Totals and rows, without the full record" },
  view: { label: "Details", hint: "The full record, without changing it" },
  edit: { label: "Edit", hint: "Everything, and can change it" },
}
export type UserLevel = keyof typeof USER_LEVELS
const ORDER = Object.keys(USER_LEVELS) as UserLevel[]
export const atLeast = (have: UserLevel, need: UserLevel) => ORDER.indexOf(have) >= ORDER.indexOf(need)

interface Area {
  label: string
  options: UserLevel[]
  /** What the levels open in this area, where it is more than the general hint. */
  hints: Partial<Record<UserLevel, string>>
  /** The page that also works with less than "edit". */
  page?: string
  /** Pages that need "edit". */
  more: string[]
}
const area = (label: string, options: UserLevel[], hints: Area["hints"], page?: string, more: string[] = []): Area => ({ label, options, hints, page, more })

/** Pages are named after `/super-admin`. */
export const USER_AREAS = {
  billing: area("Bills & payments", ORDER, { numbers: "Billed, collected and due", list: "Bill number, patient, total and due", view: "Bill lines, GST and payment", edit: "Make bills and collect payment" }, "/billing"),
  appointments: area("Appointments", ORDER, { numbers: "How many visits, cancelled and missed", list: "Time, patient, doctor and status", view: "Room, therapist and source of the booking", edit: "Book and move visits, reception desk" }, "/appointments", ["/front-desk"]),
  patients: area("Patients", ORDER, { numbers: "How many patients, and new ones", list: "Patient number, name and branch", view: "Phone, address, allergies and visits", edit: "Register patients and open their chart" }, "/patients"),
  notes: area("Notes, photos & consents", ["none", "edit"], { edit: "In the patient's chart. Also needs Patients on Edit." }),
  packages: area("Packages & loyalty", ORDER, { numbers: "Running, sold and ending soon", list: "Package, patient and end date", view: "Price and sessions used", edit: "Sell packages, points and pipeline" }, "/packages", ["/loyalty", "/pipeline"]),
  inventory: area("Inventory & pharmacy", ORDER, { numbers: "Stock value, low stock and expiry", list: "Item, quantity and expiry", view: "Cost, supplier and batches", edit: "Add stock and give medicines" }, "/inventory", ["/pharmacy"]),
  staff: area("Staff", ORDER, { numbers: "How many people work here", list: "Name, role and branch", view: "Phone, email and working hours", edit: "Add staff and set their permissions" }, "/staff", ["/staff/leave"]),
  prices: area("Prices & templates", ["none", "list", "edit"], { list: "The price list", edit: "Change prices, packages, forms and messages" }, "/treatments", ["/rooms", "/categories", "/package-catalog", "/consent-forms", "/chat-templates", "/whatsapp", "/bill-template", "/storage"]),
  checks: area("Clinic check", ["none", "view", "edit"], { view: "See the daily photos of the clinic", edit: "Send the photos, and mark them good or not" }, "/clinic-check"),
  reports: area("Dashboard & reports", ["none", "view"], { view: "Dashboard, reports and feedback" }, "/reports", ["/feedback"]),
}
export type UserArea = keyof typeof USER_AREAS
export const AREA_IDS = Object.keys(USER_AREAS) as UserArea[]
export type UserLevels = Record<UserArea, UserLevel>

export const areaHint = (id: UserArea, level: UserLevel) => USER_AREAS[id].hints[level] ?? USER_LEVELS[level].hint

/** The level, or the nearest lower one that the area has. */
const fit = (id: UserArea, level: UserLevel) => USER_AREAS[id].options.findLast((o) => atLeast(level, o)) ?? "none"
const forEachArea = (level: (id: UserArea) => UserLevel) => Object.fromEntries(AREA_IDS.map((id) => [id, fit(id, level(id))])) as UserLevels
export const everyArea = (level: UserLevel) => forEachArea(() => level)
/** From the backend, which writes "Billing": "Edit". */
export const levelsFrom = (levels: Record<string, Level>) => forEachArea((id) => (levels[id[0].toUpperCase() + id.slice(1)] ?? "None").toLowerCase() as UserLevel)

export interface UserRole {
  id: string
  name: string
  hint: string
  levels: UserLevels
}
export const USER_ROLES: UserRole[] = [
  { id: "runs", name: "Runs the branches", hint: "Day to day work, without medical notes", levels: { ...everyArea("edit"), notes: "none", staff: "view", prices: "list" } },
  { id: "numbers", name: "Numbers only", hint: "Totals of every area, no patient names", levels: everyArea("numbers") },
  { id: "lists", name: "Can see lists", hint: "Rows of every area, no full records", levels: everyArea("list") },
  { id: "accounts", name: "Accounts", hint: "Bills in full, the rest in numbers", levels: { ...everyArea("numbers"), billing: "view", packages: "list", reports: "view" } },
]

/** The zones and single branches a user looks after. A zone also brings branches added to it later. */
export interface UserPlace {
  zones: Zone[]
  branchIds: string[]
}
export interface UserSetup {
  place: UserPlace
  /** Follows this role. Missing: the levels were set for this person alone. */
  roleId?: string
  levels: UserLevels
}

export const HOME = "/super-admin"
/** Pages for everyone who is signed in. */
const FREE = [HOME, `${HOME}/profile`]

/** The area a page belongs to, and whether it needs "edit". Undefined: only for the super admin. */
function areaOf(pathname: string) {
  const path = pathname.slice(HOME.length)
  for (const id of AREA_IDS) {
    if (USER_AREAS[id].page === path) return { id, full: false }
    if (USER_AREAS[id].more.includes(path)) return { id, full: true }
  }
  // The whole chart of one patient.
  return path.startsWith("/patients/") ? { id: "patients" as const, full: true } : undefined
}

/** How a user gets a page: "no", "all" of it, or a shorter one made for the level. */
export function pageFor(pathname: string, levels: UserLevels): "no" | "all" | { area: UserArea; level: UserLevel } {
  if (FREE.includes(pathname)) return "all"
  const at = areaOf(pathname)
  if (!at) return "no"
  const level = levels[at.id]
  // Reports have nothing to change, and the clinic check hides its own buttons.
  if (level === "edit" || ((at.id === "reports" || at.id === "checks") && level === "view")) return "all"
  return level === "none" || at.full ? "no" : { area: at.id, level }
}
