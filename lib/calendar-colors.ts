import { getProcedure, procedures, staff } from "@/lib/data"
import { categoriesOf } from "@/lib/categories"

const CATEGORY_COLORS: Record<string, string> = {
  Consultation: "#64748b",
  Hair: "#f59e0b",
  Aesthetic: "#f43f5e",
  Skin: "#0ea5e9",
  Laser: "#8b5cf6",
  Wellness: "#10b981",
}

const MORE_COLORS = ["#d946ef", "#84cc16", "#14b8a6", "#f97316", "#6366f1", "#a16207"]

/** Categories the clinic adds get the spare colours. */
export function categoryColor(name: string) {
  if (CATEGORY_COLORS[name]) return CATEGORY_COLORS[name]
  const own = categoriesOf(procedures).filter((c) => !CATEGORY_COLORS[c])
  return MORE_COLORS[Math.max(0, own.indexOf(name)) % MORE_COLORS.length]
}

export const categoryColors = () => Object.fromEntries(["Consultation", ...categoriesOf(procedures)].map((c) => [c, categoryColor(c)]))

const STAFF_COLORS = ["#e57380", "#6fa37a", "#e8935c", "#5d7a2e", "#ec7fae", "#b08575", "#5b8fc7", "#d1a552"]

/** Doctors and therapists of a branch, each with a stable calendar colour. */
export function branchTeam(branchId: string, everyone = staff) {
  const team = everyone.filter((s) => s.branchId === branchId && (s.role === "doctor" || s.role === "therapist"))
  return team.map((s, i) => ({ ...s, color: STAFF_COLORS[i % STAFF_COLORS.length] }))
}

export function categoryOf(procedureId: string) {
  const p = getProcedure(procedureId)
  return p?.roomType === "Consultation" ? "Consultation" : (p?.category ?? "Consultation")
}
