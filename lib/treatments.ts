import type { AppPage, PlanTreatment, Treatment } from "@/lib/api/clinic"

export type TreatmentsById = Map<string, Treatment>
export const byId = (treatments: Treatment[]): TreatmentsById => new Map(treatments.map((t) => [t.id, t]))

/** What the sessions cost when bought one by one, before tax. */
export const separatePrice = (items: PlanTreatment[], treatments: TreatmentsById) => items.reduce((sum, i) => sum + (treatments.get(i.treatmentId)?.price ?? 0) * i.sessions, 0)

/** GST of a package. Its price is shared between the treatments, so each is taxed at its own rate. */
export function packageTax(items: PlanTreatment[], price: number, treatments: TreatmentsById) {
  const separate = separatePrice(items, treatments)
  let left = price
  return items.reduce((tax, item, i) => {
    const treatment = treatments.get(item.treatmentId)
    const share = i === items.length - 1 ? left : Math.round(separate ? (price * (treatment?.price ?? 0) * item.sessions) / separate : price / items.length)
    left -= share
    return tax + Math.round((share * (treatment?.gst ?? 0)) / 100)
  }, 0)
}

/** What patients read about a treatment that has nothing filled in yet. */
const EMPTY_PAGE: AppPage = { photos: [], description: "", concern: "", audience: "All", downtime: "", originalPrice: null, steps: [], frequency: "", idealFor: "", notIdealFor: "", beforeCare: [], afterCare: [], faqs: [] }
/** The page in the patient app. A backend from before this page sends none. */
export const pageOf = (treatment?: Treatment): AppPage => treatment?.app ?? EMPTY_PAGE

/** "-20%", or nothing without a discount. */
export const discountOf = (price: number, original: number | null) => (price && original && original > price ? `-${Math.round((1 - price / original) * 100)}%` : "")
