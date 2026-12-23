import { getProcedure, staff } from "@/lib/data"
import type { ProcedureCategory } from "@/lib/types"

export const CATEGORY_COLORS: Record<ProcedureCategory | "Consultation", string> = {
  Consultation: "#64748b",
  Hair: "#f59e0b",
  Aesthetic: "#f43f5e",
  Skin: "#0ea5e9",
  Laser: "#8b5cf6",
  Wellness: "#10b981",
}

const STAFF_COLORS = ["#e57380", "#6fa37a", "#e8935c", "#5d7a2e", "#ec7fae", "#b08575", "#5b8fc7", "#d1a552"]

/** Doctors and therapists of a branch, each with a stable calendar colour. */
export function branchTeam(branchId: string) {
  const team = staff.filter((s) => s.branchId === branchId && (s.role === "doctor" || s.role === "therapist"))
  return team.map((s, i) => ({ ...s, color: STAFF_COLORS[i % STAFF_COLORS.length] }))
}

export function categoryOf(procedureId: string) {
  const p = getProcedure(procedureId)
  return p?.roomType === "Consultation" ? "Consultation" : (p?.category ?? "Consultation")
}
