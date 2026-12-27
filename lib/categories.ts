import type { Category } from "@/lib/types"

/** The master list of treatment categories, in the order shown everywhere. Sample data: it starts the same after every refresh.
 * Use `saveCategory` and `removeCategory` from components/use-clinic-setup, which also update open screens. */
export const categories: Category[] = [
  { id: "Hair", name: "Hair", note: "Hair fall, regrowth and transplant", icon: "scissors", tone: "violet" },
  { id: "Aesthetic", name: "Aesthetic", note: "Injectables, facials and lifting", icon: "sparkles", tone: "rose" },
  { id: "Skin", name: "Skin", note: "Acne, scars and everyday skin care", icon: "droplets", tone: "sky" },
  { id: "Laser", name: "Laser", note: "Hair reduction, toning and pigmentation", icon: "zap", tone: "amber" },
  { id: "Wellness", name: "Wellness", note: "Drips, diet and nutrition", icon: "heart", tone: "emerald" },
]

/** Bills use these for visits and shop items. */
export const RESERVED_CATEGORIES = ["Consultation", "Product"]

/** Treatments and bills hold the name; this stays the same when a category is renamed. */
export const categoryKey = (name: string) => categories.find((c) => c.name === name)?.id ?? name
