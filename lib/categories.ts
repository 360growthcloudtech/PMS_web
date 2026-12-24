import type { Procedure, ProcedureCategory } from "@/lib/types"

export const BASE_CATEGORIES: ProcedureCategory[] = ["Hair", "Aesthetic", "Skin", "Laser", "Wellness"]

/** The usual categories, then the ones typed in while adding treatments. */
export function categoriesOf(procedures: Procedure[]) {
  const own = new Set(procedures.map((p) => p.category).filter((c) => !BASE_CATEGORIES.includes(c)))
  return [...BASE_CATEGORIES, ...[...own].sort((a, b) => a.localeCompare(b))]
}
