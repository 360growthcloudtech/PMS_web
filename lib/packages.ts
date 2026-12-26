import dayjs from "dayjs"
import { addDays, getProcedure, isOffered, TODAY } from "@/lib/data"
import type { PackageItem, PackagePlan, Procedure } from "@/lib/types"

export const VALID_MONTHS = [1, 3, 6, 12, 18, 24].map((m) => ({ value: String(m), label: m === 1 ? "1 month" : `${m} months` }))

/** Last day a package bought today can be used. */
export const validTillAfter = (months: number) => addDays(dayjs(TODAY).add(months, "month").format("YYYY-MM-DD"), -1)

type PriceOf = (p: Procedure) => number
const usualPrice: PriceOf = (p) => p.price

/** What the sessions cost when bought one by one, before tax. */
export const separatePrice = (items: PackageItem[], priceOf = usualPrice) => items.reduce((sum, i) => sum + (getProcedure(i.procedureId) ? priceOf(getProcedure(i.procedureId)!) : 0) * i.sessions, 0)

/** Shares the package price between its treatments, so each is taxed at its own rate. */
export function splitPrice(items: PackageItem[], price: number, priceOf = usualPrice) {
  const separate = separatePrice(items, priceOf)
  let left = price
  return items.map((item, i) => {
    const proc = getProcedure(item.procedureId)!
    const amount = i === items.length - 1 ? left : Math.round(separate ? (price * priceOf(proc) * item.sessions) / separate : price / items.length)
    left -= amount
    return { ...item, amount, gst: Math.round((amount * proc.gst) / 100) }
  })
}

export const planTax = (items: PackageItem[], price: number, priceOf = usualPrice) => splitPrice(items, price, priceOf).reduce((sum, l) => sum + l.gst, 0)

/** A branch sells a package only while it does every treatment in it. */
export const sellsPlan = (plan: PackagePlan, branchId: string) => plan.active && (!plan.branchIds?.length || plan.branchIds.includes(branchId)) && plan.items.every((i) => isOffered(getProcedure(i.procedureId)!, branchId))

export const PACKAGE_PLANS: PackagePlan[] = [
  { id: "PP-01", name: "Hair Regrowth", items: [{ procedureId: "PR-03", sessions: 6 }, { procedureId: "PR-06", sessions: 3 }], price: 42000, months: 12, active: true, notes: "One PRP a month, with mesotherapy every second month." },
  { id: "PP-02", name: "Laser Hair Free – Full Face", items: [{ procedureId: "PR-13", sessions: 8 }], price: 24000, months: 12, active: true, notes: "Sessions 4 to 6 weeks apart." },
  { id: "PP-03", name: "Bridal Glow", items: [{ procedureId: "PR-09", sessions: 3 }, { procedureId: "PR-11", sessions: 2 }, { procedureId: "PR-16", sessions: 2 }], price: 32000, months: 6, active: true, notes: "Start at least 3 months before the wedding." },
  { id: "PP-04", name: "Acne Scar Repair", items: [{ procedureId: "PR-12", sessions: 4 }, { procedureId: "PR-11", sessions: 2 }], price: 30000, months: 12, active: true },
]
