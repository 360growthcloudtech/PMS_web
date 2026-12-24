import { Droplets, Layers, type LucideIcon, Microscope, Pill, Scissors, ShoppingBag, Syringe, Zap } from "lucide-react"
import type { InventoryItem } from "@/lib/types"
import { cn } from "@/lib/utils"

const LOOKS: Record<InventoryItem["category"], { icon: LucideIcon; tone: string }> = {
  Medicine: { icon: Pill, tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  Injectable: { icon: Syringe, tone: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  Topical: { icon: Droplets, tone: "bg-teal-500/15 text-teal-700 dark:text-teal-300" },
  Retail: { icon: ShoppingBag, tone: "bg-pink-500/15 text-pink-700 dark:text-pink-300" },
  Disposable: { icon: Layers, tone: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
  "Laser Consumable": { icon: Zap, tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  "Hair Care": { icon: Scissors, tone: "bg-orange-500/15 text-orange-700 dark:text-orange-300" },
  Equipment: { icon: Microscope, tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
}

export function ItemIcon({ category, className }: { category: InventoryItem["category"]; className?: string }) {
  const { icon: Icon, tone } = LOOKS[category]
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tone, className)}>
      <Icon className="size-[18px]" aria-hidden />
    </span>
  )
}
