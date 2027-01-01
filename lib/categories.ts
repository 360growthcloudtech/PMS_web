import type { Category } from "@/lib/types"

/** Sample categories for the pages that are not connected to the backend yet. The real ones are in lib/clinic-data. */
export const categories: Category[] = [
  { id: "Hair", name: "Hair", note: "Hair fall, regrowth and transplant", icon: "scissors", tone: "violet" },
  { id: "Aesthetic", name: "Aesthetic", note: "Injectables, facials and lifting", icon: "sparkles", tone: "rose" },
  { id: "Skin", name: "Skin", note: "Acne, scars and everyday skin care", icon: "droplets", tone: "sky" },
  { id: "Laser", name: "Laser", note: "Hair reduction, toning and pigmentation", icon: "zap", tone: "amber" },
  { id: "Wellness", name: "Wellness", note: "Drips, diet and nutrition", icon: "heart", tone: "emerald" },
]

/** Treatments and bills hold the name; this stays the same when a category is renamed. */
export const categoryKey = (name: string) => categories.find((c) => c.name === name)?.id ?? name
